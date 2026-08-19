import { DurableObject } from "cloudflare:workers";

const SUPABASE_URL = "https://qdxrvzvizqtpmasajvza.supabase.co";

type AuthenticatedUser = { id:string; email?:string; displayName?:string; username?:string };
type IncomingMessage =
  | { type:"message"; content?:string; replyToId?:string|null }
  | { type:"edit"; messageId:string; content:string }
  | { type:"delete"; messageId:string }
  | { type:"reaction"; messageId:string; emoji:string }
  | { type:"pin"; messageId:string }
  | { type:"unpin"; messageId:string }
  | { type:"search"; query:string }
  | { type:"typing"; isTyping:boolean }
  | { type:"read"; messageIds?:string[] }
  | { type:"ping" };
type StoredMessage = { id:string; conversationId:string; senderId:string; senderName:string|null; content:string; createdAt:string; readAt:string|null; editedAt:string|null; deletedAt:string|null; replyToId:string|null };
type Reaction = { messageId:string; userId:string; emoji:string };
type Pin = { messageId:string; pinnedBy:string; pinnedAt:string };
type SocketAttachment = { userId:string; senderName:string|null; connectedAt:string };

function getBearerToken(request:Request):string|null {
  const authorization=request.headers.get("Authorization");
  if(authorization?.startsWith("Bearer ")) return authorization.slice(7).trim();
  const protocolHeader=request.headers.get("Sec-WebSocket-Protocol");
  if(!protocolHeader) return null;
  const protocols=protocolHeader.split(",").map(v=>v.trim()).filter(Boolean);
  const embedded=protocols.find(v=>v.startsWith("wolvex-bearer."));
  if(embedded) return embedded.slice("wolvex-bearer.".length);
  return protocols.find(v=>v!=="bearer"&&v.length>40)??null;
}
function requestedWebSocketProtocol(request:Request):string|null {
  const header=request.headers.get("Sec-WebSocket-Protocol");
  if(!header) return null;
  const protocols=header.split(",").map(v=>v.trim()).filter(Boolean);
  return protocols.find(v=>v.startsWith("wolvex-bearer."))||protocols.find(v=>v==="bearer")||null;
}
async function authenticate(request:Request,env:Env):Promise<AuthenticatedUser|null>{
  const token=getBearerToken(request);if(!token)return null;
  const response=await fetch(`${SUPABASE_URL}/auth/v1/user`,{headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,Authorization:`Bearer ${token}`}});
  if(!response.ok)return null;
  const user=await response.json() as {id?:string;email?:string;user_metadata?:{full_name?:string;name?:string;preferred_username?:string}};
  if(!user.id)return null;
  return {id:user.id,email:user.email,displayName:user.user_metadata?.full_name||user.user_metadata?.name,username:user.user_metadata?.preferred_username};
}
async function isConversationMember(conversationId:string,accessToken:string,env:Env):Promise<boolean>{
  const url=new URL(`${SUPABASE_URL}/rest/v1/conversation_members`);url.searchParams.set("select","conversation_id,user_id");url.searchParams.set("conversation_id",`eq.${conversationId}`);
  const response=await fetch(url,{headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,Authorization:`Bearer ${accessToken}`}});if(!response.ok)return false;
  const rows=await response.json() as Array<{conversation_id:string;user_id:string}>;return rows.length>0;
}
async function isRoomMember(roomId:string,accessToken:string,userId:string,env:Env):Promise<boolean>{
  const url=new URL(`${SUPABASE_URL}/rest/v1/room_members`);url.searchParams.set("select","room_id,user_id");url.searchParams.set("room_id",`eq.${roomId}`);url.searchParams.set("user_id",`eq.${userId}`);
  const response=await fetch(url,{headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,Authorization:`Bearer ${accessToken}`}});if(!response.ok)return false;
  const rows=await response.json() as Array<{room_id:string;user_id:string}>;return rows.length>0;
}

export class MyDurableObject extends DurableObject<Env>{
 private initialized=false;
 private async initialize(){
  if(this.initialized)return;
  const schemaVersion=await this.ctx.storage.get<number>("wolvex_schema_version");
  if(schemaVersion===2){this.initialized=true;return;}
  this.ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY,conversation_id TEXT NOT NULL,sender_id TEXT NOT NULL,sender_name TEXT,content TEXT NOT NULL,created_at TEXT NOT NULL,read_at TEXT,edited_at TEXT,deleted_at TEXT,reply_to_id TEXT);`);
  for(const statement of [`ALTER TABLE messages ADD COLUMN sender_name TEXT`,`ALTER TABLE messages ADD COLUMN read_at TEXT`,`ALTER TABLE messages ADD COLUMN edited_at TEXT`,`ALTER TABLE messages ADD COLUMN deleted_at TEXT`,`ALTER TABLE messages ADD COLUMN reply_to_id TEXT`]){try{this.ctx.storage.sql.exec(statement);}catch{}}
  this.ctx.storage.sql.exec(`CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);CREATE INDEX IF NOT EXISTS idx_messages_sender_read ON messages(sender_id,read_at);CREATE TABLE IF NOT EXISTS reactions (message_id TEXT NOT NULL,user_id TEXT NOT NULL,emoji TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(message_id,user_id,emoji));CREATE INDEX IF NOT EXISTS idx_reactions_message ON reactions(message_id);CREATE TABLE IF NOT EXISTS message_reads (message_id TEXT NOT NULL,user_id TEXT NOT NULL,read_at TEXT NOT NULL,PRIMARY KEY(message_id,user_id));CREATE INDEX IF NOT EXISTS idx_reads_message ON message_reads(message_id);CREATE TABLE IF NOT EXISTS pins (message_id TEXT PRIMARY KEY,pinned_by TEXT NOT NULL,pinned_at TEXT NOT NULL);`);
  await this.ctx.storage.put("wolvex_schema_version",2);
  this.initialized=true;
 }
 private broadcast(payload:unknown,exclude?:WebSocket){const data=JSON.stringify(payload);for(const socket of this.ctx.getWebSockets()){if(exclude&&socket===exclude)continue;try{socket.send(data);}catch{}}}
 private userIds(){return [...new Set(this.ctx.getWebSockets().map(s=>(s.deserializeAttachment() as SocketAttachment|null)?.userId).filter((id):id is string=>Boolean(id)))];}
 private broadcastPresence(){const onlineUserIds=this.userIds();const typers=[...new Map(this.ctx.getWebSockets().map(s=>{const a=s.deserializeAttachment() as SocketAttachment|null;return [a?.userId||'',a?.senderName||null] as const;})).values()];this.broadcast({type:"presence",onlineUserIds,onlineUsers:typers});}
 private serializeMessage(row:StoredMessage){
  const reactions=this.ctx.storage.sql.exec<Reaction>(`SELECT message_id AS messageId,user_id AS userId,emoji FROM reactions WHERE message_id=?`,row.id).toArray();
  const reads=this.ctx.storage.sql.exec<{userId:string}>(`SELECT user_id AS userId FROM message_reads WHERE message_id=?`,row.id).toArray();
  const pinned=this.ctx.storage.sql.exec<{messageId:string,pinnedBy:string,pinnedAt:string}>(`SELECT message_id AS messageId,pinned_by AS pinnedBy,pinned_at AS pinnedAt FROM pins WHERE message_id=?`,row.id).toArray()[0]||null;
  return {...row,reactions,readBy:reads.map(r=>r.userId),readCount:reads.length,pin:pinned};
 }
 async fetch(request:Request):Promise<Response>{
  await this.initialize();
  if(request.headers.get("Upgrade")?.toLowerCase()!=="websocket")return Response.json({ok:true,service:"WOLVEX Chat Durable Object"});
  const userId=request.headers.get("X-Wolvex-User-Id");const senderName=request.headers.get("X-Wolvex-User-Name")||null;if(!userId)return new Response("Unauthorized",{status:401});
  const pair=new WebSocketPair();const [client,server]=Object.values(pair);this.ctx.acceptWebSocket(server);server.serializeAttachment({userId,senderName,connectedAt:new Date().toISOString()} satisfies SocketAttachment);server.send(JSON.stringify({type:"history",messages:this.getHistory()}));this.broadcastPresence();
  const protocol=requestedWebSocketProtocol(request);const headers=protocol?{"Sec-WebSocket-Protocol":protocol}:undefined;return new Response(null,{status:101,webSocket:client,headers});
 }
 webSocketMessage(ws:WebSocket,message:string|ArrayBuffer){try{
  const raw=typeof message==="string"?message:new TextDecoder().decode(message);const payload=JSON.parse(raw) as IncomingMessage;const attachment=ws.deserializeAttachment() as SocketAttachment|null;if(!attachment?.userId)return ws.send(JSON.stringify({type:"error",message:"Unauthorized WebSocket."}));
  if(payload.type==="ping"){ws.send(JSON.stringify({type:"pong"}));return;}
  if(payload.type==="typing"){this.broadcast({type:"typing",userId:attachment.userId,userName:attachment.senderName,isTyping:Boolean(payload.isTyping)},ws);return;}
  if(payload.type==="search"){
   const q=(payload.query||"").trim();if(!q){ws.send(JSON.stringify({type:"search",results:[]}));return;}
   const rows=this.ctx.storage.sql.exec<StoredMessage>(`SELECT id,conversation_id AS conversationId,sender_id AS senderId,sender_name AS senderName,content,created_at AS createdAt,read_at AS readAt,edited_at AS editedAt,deleted_at AS deletedAt,reply_to_id AS replyToId FROM messages WHERE deleted_at IS NULL AND (content LIKE ? COLLATE NOCASE OR sender_name LIKE ? COLLATE NOCASE) ORDER BY created_at DESC LIMIT 50`,`%${q}%`,`%${q}%`).toArray();
   ws.send(JSON.stringify({type:"search",results:rows.map(r=>this.serializeMessage(r))}));return;
  }
  if(payload.type==="read"){
   const readAt=new Date().toISOString();const ids=Array.from(new Set((payload.messageIds??[]).filter(Boolean)));
   if(ids.length){for(const id of ids)this.ctx.storage.sql.exec(`INSERT OR REPLACE INTO message_reads(message_id,user_id,read_at) VALUES(?,?,?)`,id,attachment.userId,readAt);this.ctx.storage.sql.exec(`UPDATE messages SET read_at=COALESCE(read_at,?) WHERE id IN (${ids.map(()=>"?").join(",")}) AND sender_id!=?`,readAt,...ids,attachment.userId);}
   else{const rows=this.ctx.storage.sql.exec<{id:string}>(`SELECT id FROM messages WHERE sender_id!=? AND deleted_at IS NULL`,attachment.userId).toArray();for(const row of rows)this.ctx.storage.sql.exec(`INSERT OR REPLACE INTO message_reads(message_id,user_id,read_at) VALUES(?,?,?)`,row.id,attachment.userId,readAt);}
   this.broadcast({type:"read",userId:attachment.userId,readAt,messageIds:ids});return;
  }
  if(payload.type==="reaction"){
   const emoji=(payload.emoji||"").trim();if(!emoji||emoji.length>8){return ws.send(JSON.stringify({type:"error",message:"Invalid reaction."}));}
   const existing=this.ctx.storage.sql.exec(`SELECT 1 FROM reactions WHERE message_id=? AND user_id=? AND emoji=?`,payload.messageId,attachment.userId,emoji).toArray();if(existing.length)this.ctx.storage.sql.exec(`DELETE FROM reactions WHERE message_id=? AND user_id=? AND emoji=?`,payload.messageId,attachment.userId,emoji);else this.ctx.storage.sql.exec(`INSERT INTO reactions(message_id,user_id,emoji,created_at) VALUES(?,?,?,?)`,payload.messageId,attachment.userId,emoji,new Date().toISOString());
   this.broadcast({type:"reaction",messageId:payload.messageId,reactions:this.getReactions(payload.messageId)});return;
  }
  if(payload.type==="pin"||payload.type==="unpin"){
   if(payload.type==="pin")this.ctx.storage.sql.exec(`INSERT OR REPLACE INTO pins(message_id,pinned_by,pinned_at) VALUES(?,?,?)`,payload.messageId,attachment.userId,new Date().toISOString());else this.ctx.storage.sql.exec(`DELETE FROM pins WHERE message_id=?`,payload.messageId);
   this.broadcast({type:"pin",messageId:payload.messageId,pin:this.getPin(payload.messageId)});return;
  }
  if(payload.type==="edit"){
   const content=(payload.content||"").trim();if(!content)return ws.send(JSON.stringify({type:"error",message:"Message cannot be empty."}));const row=this.ctx.storage.sql.exec<StoredMessage>(`SELECT id,conversation_id AS conversationId,sender_id AS senderId,sender_name AS senderName,content,created_at AS createdAt,read_at AS readAt,edited_at AS editedAt,deleted_at AS deletedAt,reply_to_id AS replyToId FROM messages WHERE id=?`,payload.messageId).toArray()[0];if(!row)return ws.send(JSON.stringify({type:"error",message:"Message not found."}));if(row.senderId!==attachment.userId)return ws.send(JSON.stringify({type:"error",message:"Only the sender can edit this message."}));const editedAt=new Date().toISOString();this.ctx.storage.sql.exec(`UPDATE messages SET content=?,edited_at=?,deleted_at=NULL WHERE id=?`,content,editedAt,payload.messageId);this.broadcast({type:"edit",message:this.serializeMessage({...row,content,editedAt,deletedAt:null})});return;
  }
  if(payload.type==="delete"){
   const row=this.ctx.storage.sql.exec<StoredMessage>(`SELECT id,conversation_id AS conversationId,sender_id AS senderId,sender_name AS senderName,content,created_at AS createdAt,read_at AS readAt,edited_at AS editedAt,deleted_at AS deletedAt,reply_to_id AS replyToId FROM messages WHERE id=?`,payload.messageId).toArray()[0];if(!row)return ws.send(JSON.stringify({type:"error",message:"Message not found."}));if(row.senderId!==attachment.userId)return ws.send(JSON.stringify({type:"error",message:"Only the sender can delete this message."}));const deletedAt=new Date().toISOString();this.ctx.storage.sql.exec(`UPDATE messages SET deleted_at=?,content='' WHERE id=?`,deletedAt,payload.messageId);this.broadcast({type:"delete",messageId:payload.messageId,deletedAt});return;
  }
  if(payload.type!=="message"){ws.send(JSON.stringify({type:"error",message:"Unsupported message type."}));return;}
  const content=(payload.content||"").trim();if(!content){ws.send(JSON.stringify({type:"error",message:"Message cannot be empty."}));return;}
  const chatMessage:StoredMessage={id:crypto.randomUUID(),conversationId:this.ctx.id.toString(),senderId:attachment.userId,senderName:attachment.senderName,content,createdAt:new Date().toISOString(),readAt:null,editedAt:null,deletedAt:null,replyToId:payload.replyToId||null};
  this.ctx.storage.sql.exec(`INSERT INTO messages (id,conversation_id,sender_id,sender_name,content,created_at,read_at,edited_at,deleted_at,reply_to_id) VALUES (?,?,?,?,?,?,?,?,?,?)`,chatMessage.id,chatMessage.conversationId,chatMessage.senderId,chatMessage.senderName,chatMessage.content,chatMessage.createdAt,chatMessage.readAt,chatMessage.editedAt,chatMessage.deletedAt,chatMessage.replyToId);this.broadcast({type:"message",message:this.serializeMessage(chatMessage)});
 }catch{ws.send(JSON.stringify({type:"error",message:"Invalid WebSocket payload."}));}}
 webSocketClose(){this.broadcastPresence()}webSocketError(){this.broadcastPresence()}
 private getHistory(){return this.ctx.storage.sql.exec<StoredMessage>(`SELECT id,conversation_id AS conversationId,sender_id AS senderId,sender_name AS senderName,content,created_at AS createdAt,read_at AS readAt,edited_at AS editedAt,deleted_at AS deletedAt,reply_to_id AS replyToId FROM messages ORDER BY created_at ASC LIMIT 500`).toArray().map(row=>this.serializeMessage(row));}
 private getReactions(messageId:string){return this.ctx.storage.sql.exec<Reaction>(`SELECT message_id AS messageId,user_id AS userId,emoji FROM reactions WHERE message_id=? ORDER BY created_at ASC`,messageId).toArray();}
 private getPin(messageId:string){return this.ctx.storage.sql.exec<Pin>(`SELECT message_id AS messageId,pinned_by AS pinnedBy,pinned_at AS pinnedAt FROM pins WHERE message_id=?`,messageId).toArray()[0]||null;}
}

export default {async fetch(request:Request,env:Env):Promise<Response>{
 if(request.method==="OPTIONS")return new Response(null,{status:204});
 const url=new URL(request.url);if(url.pathname==="/health")return Response.json({ok:true,service:"WOLVEX Chat Worker",auth:"Supabase JWT",media:"deferred",rooms:"realtime"});
 const roomMatch=url.pathname.match(/^\/ws\/room\/([^/]+)(?:\/([^/]+))?$/);if(roomMatch){const roomId=decodeURIComponent(roomMatch[1]);const section=decodeURIComponent(roomMatch[2]||"introducing");const token=getBearerToken(request);if(!token)return new Response("Missing Supabase access token",{status:401});const user=await authenticate(request,env);if(!user)return new Response("Invalid or expired Supabase token",{status:401});if(!(await isRoomMember(roomId,token,user.id,env)))return new Response("You are not a member of this room",{status:403});const durableName=`room:${roomId}:${section||"crown"}`;const id=env.MY_DURABLE_OBJECT.idFromName(durableName),stub=env.MY_DURABLE_OBJECT.get(id),headers=new Headers(request.headers);headers.set("X-Wolvex-User-Id",user.id);headers.set("X-Wolvex-User-Name",user.displayName||user.username||user.email||user.id.slice(0,8));return stub.fetch(new Request(request,{headers}));}
 const match=url.pathname.match(/^\/ws\/([^/]+)$/);if(!match)return Response.json({ok:false,message:"Use /ws/:conversationId or /ws/room/:roomId/:section"},{status:404});const conversationId=decodeURIComponent(match[1]);const token=getBearerToken(request);if(!token)return new Response("Missing Supabase access token",{status:401});const user=await authenticate(request,env);if(!user)return new Response("Invalid or expired Supabase token",{status:401});if(!(await isConversationMember(conversationId,token,env)))return new Response("You are not a member of this conversation",{status:403});const id=env.MY_DURABLE_OBJECT.idFromName(conversationId),stub=env.MY_DURABLE_OBJECT.get(id),headers=new Headers(request.headers);headers.set("X-Wolvex-User-Id",user.id);headers.set("X-Wolvex-User-Name",user.displayName||user.username||user.email||user.id.slice(0,8));return stub.fetch(new Request(request,{headers}));
}} satisfies ExportedHandler<Env>;
