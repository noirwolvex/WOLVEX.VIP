import { DurableObject } from "cloudflare:workers";

const SUPABASE_URL = "https://qdxrvzvizqtpmasajvza.supabase.co";
const MAX_MEDIA_BYTES = 25 * 1024 * 1024;

type AuthenticatedUser = { id: string; email?: string };

type Attachment = {
  key: string;
  name: string;
  type: string;
  size: number;
};

type IncomingMessage =
  | { type: "message"; content?: string; attachment?: Attachment }
  | { type: "typing"; isTyping: boolean }
  | { type: "read"; messageIds?: string[] }
  | { type: "ping" };

type StoredMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  createdAt: string;
  readAt: string | null;
  attachmentKey: string | null;
  attachmentName: string | null;
  attachmentType: string | null;
  attachmentSize: number | null;
};

type SocketAttachment = { userId: string; connectedAt: string };

function corsHeaders(request: Request): Headers {
  const origin = request.headers.get("Origin") || "*";
  return new Headers({
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Vary": "Origin",
  });
}

function responseWithCors(request: Request, init: ResponseInit = {}, body: BodyInit | null = null): Response {
  const headers = new Headers(init.headers);
  const cors = corsHeaders(request);
  cors.forEach((value, key) => headers.set(key, value));
  return new Response(body, { ...init, headers });
}

function getBearerToken(request: Request): string | null {
  const authorization = request.headers.get("Authorization");
  if (authorization?.startsWith("Bearer ")) return authorization.slice("Bearer ".length).trim();

  const protocolHeader = request.headers.get("Sec-WebSocket-Protocol");
  if (!protocolHeader) return null;
  const protocols = protocolHeader.split(",").map((value) => value.trim()).filter(Boolean);
  return protocols.find((value) => value !== "bearer" && value.length > 40) ?? null;
}

async function authenticate(request: Request, env: Env): Promise<AuthenticatedUser | null> {
  const token = getBearerToken(request);
  if (!token) return null;
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return null;
  const user = (await response.json()) as { id?: string; email?: string };
  return user.id ? { id: user.id, email: user.email } : null;
}

async function isConversationMember(conversationId: string, accessToken: string, env: Env): Promise<boolean> {
  const url = new URL(`${SUPABASE_URL}/rest/v1/conversation_members`);
  url.searchParams.set("select", "conversation_id,user_id");
  url.searchParams.set("conversation_id", `eq.${conversationId}`);
  const response = await fetch(url, {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) return false;
  const rows = (await response.json()) as Array<{ conversation_id: string; user_id: string }>;
  return rows.length > 0;
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 140) || "file";
}

function isAllowedMedia(file: File): boolean {
  if (file.size <= 0 || file.size > MAX_MEDIA_BYTES) return false;
  return Boolean(file.type);
}

export class MyDurableObject extends DurableObject<Env> {
  private initialize() {
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL,
        read_at TEXT,
        attachment_key TEXT,
        attachment_name TEXT,
        attachment_type TEXT,
        attachment_size INTEGER
      );
    `);

    for (const statement of [
      `ALTER TABLE messages ADD COLUMN read_at TEXT`,
      `ALTER TABLE messages ADD COLUMN attachment_key TEXT`,
      `ALTER TABLE messages ADD COLUMN attachment_name TEXT`,
      `ALTER TABLE messages ADD COLUMN attachment_type TEXT`,
      `ALTER TABLE messages ADD COLUMN attachment_size INTEGER`,
    ]) {
      try {
        this.ctx.storage.sql.exec(statement);
      } catch {
        // Column already exists.
      }
    }

    this.ctx.storage.sql.exec(`
      CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);
      CREATE INDEX IF NOT EXISTS idx_messages_sender_read ON messages(sender_id, read_at);
    `);
  }

  private broadcast(payload: unknown, exclude?: WebSocket) {
    const data = JSON.stringify(payload);
    for (const socket of this.ctx.getWebSockets()) {
      if (exclude && socket === exclude) continue;
      try { socket.send(data); } catch { /* disconnected */ }
    }
  }

  private broadcastPresence() {
    const onlineUserIds = [...new Set(
      this.ctx.getWebSockets()
        .map((socket) => (socket.deserializeAttachment() as SocketAttachment | null)?.userId)
        .filter((id): id is string => Boolean(id)),
    )];
    this.broadcast({ type: "presence", onlineUserIds });
  }

  async fetch(request: Request): Promise<Response> {
    this.initialize();
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return Response.json({ ok: true, service: "WOLVEX Chat Durable Object" });
    }
    const userId = request.headers.get("X-Wolvex-User-Id");
    if (!userId) return new Response("Unauthorized", { status: 401 });

    const webSocketPair = new WebSocketPair();
    const [client, server] = Object.values(webSocketPair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ userId, connectedAt: new Date().toISOString() } satisfies SocketAttachment);
    server.send(JSON.stringify({ type: "history", messages: this.getHistory() }));
    this.broadcastPresence();

    return new Response(null, { status: 101, webSocket: client, headers: { "Sec-WebSocket-Protocol": "bearer" } });
  }

  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    try {
      const raw = typeof message === "string" ? message : new TextDecoder().decode(message);
      const payload = JSON.parse(raw) as IncomingMessage;
      const attachment = ws.deserializeAttachment() as SocketAttachment | null;
      if (!attachment?.userId) {
        ws.send(JSON.stringify({ type: "error", message: "Unauthorized WebSocket." }));
        return;
      }

      if (payload.type === "ping") {
        ws.send(JSON.stringify({ type: "pong" }));
        return;
      }

      if (payload.type === "typing") {
        this.broadcast({ type: "typing", userId: attachment.userId, isTyping: Boolean(payload.isTyping) }, ws);
        return;
      }

      if (payload.type === "read") {
        const readAt = new Date().toISOString();
        const ids = Array.from(new Set((payload.messageIds ?? []).filter(Boolean)));
        if (ids.length) {
          const placeholders = ids.map(() => "?").join(", ");
          this.ctx.storage.sql.exec(
            `UPDATE messages SET read_at = ? WHERE id IN (${placeholders}) AND sender_id != ?`,
            readAt, ...ids, attachment.userId,
          );
        } else {
          this.ctx.storage.sql.exec(`UPDATE messages SET read_at = ? WHERE sender_id != ? AND read_at IS NULL`, readAt, attachment.userId);
        }
        this.broadcast({ type: "read", userId: attachment.userId, readAt, messageIds: ids });
        return;
      }

      if (payload.type !== "message") {
        ws.send(JSON.stringify({ type: "error", message: "Unsupported message type." }));
        return;
      }

      const content = (payload.content || "").trim();
      const media = payload.attachment;
      if (!content && !media) {
        ws.send(JSON.stringify({ type: "error", message: "Message cannot be empty." }));
        return;
      }

      if (media && (!media.key || !media.name || !media.type || !Number.isFinite(media.size) || media.size <= 0 || media.size > MAX_MEDIA_BYTES)) {
        ws.send(JSON.stringify({ type: "error", message: "Invalid attachment." }));
        return;
      }

      const chatMessage: StoredMessage = {
        id: crypto.randomUUID(),
        conversationId: this.ctx.id.toString(),
        senderId: attachment.userId,
        content,
        createdAt: new Date().toISOString(),
        readAt: null,
        attachmentKey: media?.key || null,
        attachmentName: media?.name || null,
        attachmentType: media?.type || null,
        attachmentSize: media?.size || null,
      };

      this.ctx.storage.sql.exec(
        `INSERT INTO messages (id, conversation_id, sender_id, content, created_at, read_at, attachment_key, attachment_name, attachment_type, attachment_size)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        chatMessage.id,
        chatMessage.conversationId,
        chatMessage.senderId,
        chatMessage.content,
        chatMessage.createdAt,
        chatMessage.readAt,
        chatMessage.attachmentKey,
        chatMessage.attachmentName,
        chatMessage.attachmentType,
        chatMessage.attachmentSize,
      );
      this.broadcast({ type: "message", message: chatMessage });
    } catch {
      ws.send(JSON.stringify({ type: "error", message: "Invalid WebSocket payload." }));
    }
  }

  webSocketClose() { this.broadcastPresence(); }
  webSocketError() { this.broadcastPresence(); }

  private getHistory(): StoredMessage[] {
    return this.ctx.storage.sql.exec<StoredMessage>(
      `SELECT id, conversation_id AS conversationId, sender_id AS senderId, content,
              created_at AS createdAt, read_at AS readAt,
              attachment_key AS attachmentKey, attachment_name AS attachmentName,
              attachment_type AS attachmentType, attachment_size AS attachmentSize
       FROM messages ORDER BY created_at ASC LIMIT 500`,
    ).toArray();
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") return responseWithCors(request, { status: 204 });

    const url = new URL(request.url);
    if (url.pathname === "/health") return responseWithCors(request, { status: 200, headers: { "Content-Type": "application/json" } }, JSON.stringify({ ok: true, service: "WOLVEX Chat Worker", auth: "Supabase JWT", media: "R2" }));

    const mediaMatch = url.pathname.match(/^\/media\/([^/]+)(?:\/(.+))?$/);
    if (mediaMatch) {
      const conversationId = decodeURIComponent(mediaMatch[1]);
      const objectKey = mediaMatch[2] ? decodeURIComponent(mediaMatch[2]) : "";
      const token = getBearerToken(request);
      if (!token) return responseWithCors(request, { status: 401 }, "Missing Supabase access token");
      const user = await authenticate(request, env);
      if (!user) return responseWithCors(request, { status: 401 }, "Invalid or expired Supabase token");
      if (!(await isConversationMember(conversationId, token, env))) return responseWithCors(request, { status: 403 }, "You are not a member of this conversation");

      if (request.method === "POST") {
        if (!objectKey) {
          const form = await request.formData();
          const file = form.get("file");
          if (!(file instanceof File) || !isAllowedMedia(file)) {
            return responseWithCors(request, { status: 400, headers: { "Content-Type": "application/json" } }, JSON.stringify({ error: "Invalid file. Maximum size is 25 MB." }));
          }
          const safeName = sanitizeFileName(file.name);
          const key = `${conversationId}/${user.id}/${crypto.randomUUID()}-${safeName}`;
          await env.CHAT_MEDIA.put(key, file.stream(), {
            httpMetadata: { contentType: file.type || "application/octet-stream" },
            customMetadata: { conversationId, userId: user.id, originalName: file.name },
          });
          return responseWithCors(request, { status: 200, headers: { "Content-Type": "application/json" } }, JSON.stringify({ key, name: file.name, type: file.type || "application/octet-stream", size: file.size }));
        }
      }

      if (request.method === "GET" && objectKey) {
        const object = await env.CHAT_MEDIA.get(objectKey);
        if (!object) return responseWithCors(request, { status: 404 }, "File not found");
        const headers = new Headers();
        object.writeHttpMetadata(headers);
        headers.set("etag", object.httpEtag);
        headers.set("cache-control", "private, max-age=3600");
        const cors = corsHeaders(request);
        cors.forEach((value, key) => headers.set(key, value));
        return new Response(object.body, { status: 200, headers });
      }

      return responseWithCors(request, { status: 405, headers: { Allow: "GET, POST, OPTIONS" } }, "Method not allowed");
    }

    const match = url.pathname.match(/^\/ws\/([^/]+)$/);
    if (!match) return responseWithCors(request, { status: 404, headers: { "Content-Type": "application/json" } }, JSON.stringify({ ok: false, message: "Use /ws/:conversationId" }));
    const conversationId = decodeURIComponent(match[1]);
    if (!conversationId) return responseWithCors(request, { status: 400 }, "conversationId is required");

    const token = getBearerToken(request);
    if (!token) return new Response("Missing Supabase access token", { status: 401 });
    const user = await authenticate(request, env);
    if (!user) return new Response("Invalid or expired Supabase token", { status: 401 });
    if (!(await isConversationMember(conversationId, token, env))) return new Response("You are not a member of this conversation", { status: 403 });

    const id = env.MY_DURABLE_OBJECT.idFromName(conversationId);
    const stub = env.MY_DURABLE_OBJECT.get(id);
    const headers = new Headers(request.headers);
    headers.set("X-Wolvex-User-Id", user.id);
    return stub.fetch(new Request(request, { headers }));
  },
} satisfies ExportedHandler<Env>;
