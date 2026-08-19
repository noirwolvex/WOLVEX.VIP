import { DurableObject } from "cloudflare:workers";

const SUPABASE_URL = "https://qdxrvzvizqtpmasajvza.supabase.co";

type AuthenticatedUser = { id:string; email?:string; displayName?:string; username?:string };
type IncomingMessage = { type:"message"; content?:string } | { type:"typing"; isTyping:boolean } | { type:"read"; messageIds?:string[] } | { type:"ping" };
type StoredMessage = { id:string; conversationId:string; senderId:string; senderName:string|null; content:string; createdAt:string; readAt:string|null };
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
 private initialize(){
  this.ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY,conversation_id TEXT NOT NULL,sender_id TEXT NOT NULL,sender_name TEXT,content TEXT NOT NULL,created_at TEXT NOT NULL,read_at TEXT);`);
  for(const statement of [`ALTER TABLE messages ADD COLUMN sender_name TEXT`,`ALTER TABLE messages ADD COLUMN read_at TEXT`]){try{this.ctx.storage.sql.exec(statement);}catch{}}
  this.ctx.storage.sql.exec(`CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);CREATE INDEX IF NOT EXISTS idx_messages_sender_read ON messages(sender_id,read_at);`);
 }
 private broadcast(payload:unknown,exclude?:WebSocket){const data=JSON.stringify(payload);for(const socket of this.ctx.getWebSockets()){if(exclude&&socket===exclude)continue;try{socket.send(data);}catch{}}}
 private broadcastPresence(){const onlineUserIds=[...new Set(this.ctx.getWebSockets().map(s=>(s.deserializeAttachment() as SocketAttachment|null)?.userId).filter((id):id is string=>Boolean(id)))];this.broadcast({type:"presence",onlineUserIds});}
 async fetch(request:Request):Promise<Response>{
  this.initialize();
  if(request.headers.get("Upgrade")?.toLowerCase()!=="websocket")return Response.json({ok:true,service:"WOLVEX Chat Durable Object"});
  const userId=request.headers.get("X-Wolvex-User-Id");const senderName=request.headers.get("X-Wolvex-User-Name")||null;if(!userId)return new Response("Unauthorized",{status:401});
  const pair=new WebSocketPair();const [client,server]=Object.values(pair);this.ctx.acceptWebSocket(server);server.serializeAttachment({userId,senderName,connectedAt:new Date().toISOString()} satisfies SocketAttachment);server.send(JSON.stringify({type:"history",messages:this.getHistory()}));this.broadcastPresence();
  const protocol=requestedWebSocketProtocol(request);const headers=protocol?{"Sec-WebSocket-Protocol":protocol}:undefined;return new Response(null,{status:101,webSocket:client,headers});
 }
 webSocketMessage(ws:WebSocket,message:string|ArrayBuffer){try{
  const raw=typeof message==="string"?message:new TextDecoder().decode(message);const payload=JSON.parse(raw) as IncomingMessage;const attachment=ws.deserializeAttachment() as SocketAttachment|null;if(!attachment?.userId)return ws.send(JSON.stringify({type:"error",message:"Unauthorized WebSocket."}));
  if(payload.type==="ping"){ws.send(JSON.stringify({type:"pong"}));return;}
  if(payload.type==="typing"){this.broadcast({type:"typing",userId:attachment.userId,isTyping:Boolean(payload.isTyping)},ws);return;}
  if(payload.type==="read"){const readAt=new Date().toISOString();const ids=Array.from(new Set((payload.messageIds??[]).filter(Boolean)));if(ids.length){const placeholders=ids.map(()=>"?").join(", ");this.ctx.storage.sql.exec(`UPDATE messages SET read_at=? WHERE id IN (${placeholders}) AND sender_id!=?`,readAt,...ids,attachment.userId);}else this.ctx.storage.sql.exec(`UPDATE messages SET read_at=? WHERE sender_id!=? AND read_at IS NULL`,readAt,attachment.userId);this.broadcast({type:"read",userId:attachment.userId,readAt,messageIds:ids});return;}
  if(payload.type!=="message"){ws.send(JSON.stringify({type:"error",message:"Unsupported message type."}));return;}
  const content=(payload.content||"").trim();if(!content){ws.send(JSON.stringify({type:"error",message:"Message cannot be empty."}));return;}
  const chatMessage:StoredMessage={id:crypto.randomUUID(),conversationId:this.ctx.id.toString(),senderId:attachment.userId,senderName:attachment.senderName,content,createdAt:new Date().toISOString(),readAt:null};
  this.ctx.storage.sql.exec(`INSERT INTO messages (id,conversation_id,sender_id,sender_name,content,created_at,read_at) VALUES (?,?,?,?,?,?,?)`,chatMessage.id,chatMessage.conversationId,chatMessage.senderId,chatMessage.senderName,chatMessage.content,chatMessage.createdAt,chatMessage.readAt);this.broadcast({type:"message",message:chatMessage});
 }catch{ws.send(JSON.stringify({type:"error",message:"Invalid WebSocket payload."}));}}
 webSocketClose(){this.broadcastPresence()}webSocketError(){this.broadcastPresence()}
 private getHistory():StoredMessage[]{return this.ctx.storage.sql.exec<StoredMessage>(`SELECT id,conversation_id AS conversationId,sender_id AS senderId,sender_name AS senderName,content,created_at AS createdAt,read_at AS readAt FROM messages ORDER BY created_at ASC LIMIT 500`).toArray();}
}

export default {async fetch(request:Request,env:Env):Promise<Response>{
 if(request.method==="OPTIONS")return new Response(null,{status:204});
 const url=new URL(request.url);if(url.pathname==="/health")return Response.json({ok:true,service:"WOLVEX Chat Worker",auth:"Supabase JWT",media:"deferred",rooms:"realtime"});
 const roomMatch=url.pathname.match(/^\/ws\/room\/([^/]+)(?:\/([^/]+))?$/);if(roomMatch){const roomId=decodeURIComponent(roomMatch[1]);const section=decodeURIComponent(roomMatch[2]||"introducing");const token=getBearerToken(request);if(!token)return new Response("Missing Supabase access token",{status:401});const user=await authenticate(request,env);if(!user)return new Response("Invalid or expired Supabase token",{status:401});if(!(await isRoomMember(roomId,token,user.id,env)))return new Response("You are not a member of this room",{status:403});const durableName=section==="introducing"?`room:${roomId}`:`room:${roomId}:${section}`;const id=env.MY_DURABLE_OBJECT.idFromName(durableName),stub=env.MY_DURABLE_OBJECT.get(id),headers=new Headers(request.headers);headers.set("X-Wolvex-User-Id",user.id);headers.set("X-Wolvex-User-Name",user.displayName||user.username||user.email||user.id.slice(0,8));return stub.fetch(new Request(request,{headers}));}
 const match=url.pathname.match(/^\/ws\/([^/]+)$/);if(!match)return Response.json({ok:false,message:"Use /ws/:conversationId or /ws/room/:roomId/:section"},{status:404});const conversationId=decodeURIComponent(match[1]);const token=getBearerToken(request);if(!token)return new Response("Missing Supabase access token",{status:401});const user=await authenticate(request,env);if(!user)return new Response("Invalid or expired Supabase token",{status:401});if(!(await isConversationMember(conversationId,token,env)))return new Response("You are not a member of this conversation",{status:403});const id=env.MY_DURABLE_OBJECT.idFromName(conversationId),stub=env.MY_DURABLE_OBJECT.get(id),headers=new Headers(request.headers);headers.set("X-Wolvex-User-Id",user.id);headers.set("X-Wolvex-User-Name",user.displayName||user.username||user.email||user.id.slice(0,8));return stub.fetch(new Request(request,{headers}));
}} satisfies ExportedHandler<Env>;
