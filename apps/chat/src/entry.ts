import worker, { MyDurableObject } from './index';

export { MyDurableObject };

const SUPABASE_URL = 'https://qdxrvzvizqtpmasajvza.supabase.co';
const GLOBAL_CONVERSATION_ID = '00000000-0000-0000-0000-000000000001';
const MIGRATION_HEADER = 'X-Wolvex-Migration';
const MIGRATION_CONVERSATION_HEADER = 'X-Wolvex-Migration-Conversation';

const originalDurableFetch = MyDurableObject.prototype.fetch;

MyDurableObject.prototype.fetch = async function(request: Request): Promise<Response> {
  const migrationSecret = request.headers.get(MIGRATION_HEADER);
  if (migrationSecret) {
    const conversationId = request.headers.get(MIGRATION_CONVERSATION_HEADER);
    if (!conversationId || conversationId === GLOBAL_CONVERSATION_ID) {
      return Response.json({ ok: false, error: 'Global or missing conversation is not migratable.' }, { status: 400 });
    }

    const self = this as any;
    const tableExists = (name: string) => Boolean(
      self.ctx.storage.sql.exec(
        `SELECT name FROM sqlite_master WHERE type='table' AND name=? LIMIT 1`,
        name,
      ).toArray()[0],
    );

    const messages = tableExists('messages')
      ? self.ctx.storage.sql.exec(
          `SELECT id,conversation_id AS conversationId,sender_id AS senderId,sender_name AS senderName,content,created_at AS createdAt,read_at AS readAt,edited_at AS editedAt,deleted_at AS deletedAt,reply_to_id AS replyToId FROM messages ORDER BY created_at ASC`,
        ).toArray()
      : [];
    const reactions = tableExists('reactions')
      ? self.ctx.storage.sql.exec(
          `SELECT message_id AS messageId,user_id AS userId,emoji,created_at AS createdAt FROM reactions ORDER BY created_at ASC`,
        ).toArray()
      : [];
    const reads = tableExists('message_reads')
      ? self.ctx.storage.sql.exec(
          `SELECT message_id AS messageId,user_id AS userId,read_at AS readAt FROM message_reads ORDER BY read_at ASC`,
        ).toArray()
      : [];
    const pins = tableExists('pins')
      ? self.ctx.storage.sql.exec(
          `SELECT message_id AS messageId,pinned_by AS pinnedBy,pinned_at AS pinnedAt FROM pins ORDER BY pinned_at ASC`,
        ).toArray()
      : [];

    return Response.json({
      ok: true,
      conversationId,
      messages,
      reactions,
      reads,
      pins,
    });
  }

  return originalDurableFetch.call(this, request);
};

async function adminUpsert(env: Env, table: string, rows: unknown[]) {
  if (!rows.length) return;
  const chunks: unknown[][] = [];
  for (let i = 0; i < rows.length; i += 100) chunks.push(rows.slice(i, i + 100));

  for (const chunk of chunks) {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(chunk),
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Supabase ${table} migration failed (${response.status}): ${detail.slice(0, 500)}`);
    }
  }
}

async function migratePrivateChats(request: Request, env: Env): Promise<Response> {
  const expected = env.CHAT_MIGRATION_SECRET;
  if (!expected) return new Response('CHAT_MIGRATION_SECRET is not configured.', { status: 503 });
  const supplied = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '').trim();
  if (!supplied || supplied !== expected) return new Response('Unauthorized.', { status: 401 });
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return new Response('SUPABASE_SERVICE_ROLE_KEY is not configured.', { status: 503 });

  const conversationsResponse = await fetch(`${SUPABASE_URL}/rest/v1/conversations?select=id,created_at,updated_at&order=created_at.asc`, {
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    },
  });
  if (!conversationsResponse.ok) return new Response(await conversationsResponse.text(), { status: 502 });
  const conversations = (await conversationsResponse.json() as Array<{ id: string; created_at: string; updated_at: string }>).filter(
    (conversation) => conversation.id !== GLOBAL_CONVERSATION_ID,
  );

  const summary: Array<Record<string, unknown>> = [];
  const migrationHeaders = new Headers();
  migrationHeaders.set(MIGRATION_HEADER, expected);

  for (const conversation of conversations) {
    const id = env.MY_DURABLE_OBJECT.idFromName(conversation.id);
    const stub = env.MY_DURABLE_OBJECT.get(id);
    const headers = new Headers(migrationHeaders);
    headers.set(MIGRATION_CONVERSATION_HEADER, conversation.id);
    const snapshotResponse = await stub.fetch(new Request('https://internal.wolvex/migrate-private', { headers }));
    if (!snapshotResponse.ok) {
      summary.push({ conversationId: conversation.id, ok: false, status: snapshotResponse.status });
      continue;
    }

    const snapshot = await snapshotResponse.json() as {
      conversationId: string;
      messages: Array<Record<string, unknown>>;
      reactions: Array<Record<string, unknown>>;
      reads: Array<Record<string, unknown>>;
      pins: Array<Record<string, unknown>>;
    };

    const messages = snapshot.messages.map((row) => ({
      id: row.id,
      conversation_id: row.conversationId,
      sender_id: row.senderId,
      sender_name: row.senderName ?? null,
      content: row.content,
      created_at: row.createdAt,
      read_at: row.readAt ?? null,
      edited_at: row.editedAt ?? null,
      deleted_at: row.deletedAt ?? null,
      reply_to_id: row.replyToId ?? null,
    }));
    const reactions = snapshot.reactions.map((row) => ({
      message_id: row.messageId,
      user_id: row.userId,
      emoji: row.emoji,
      created_at: row.createdAt,
    }));
    const reads = snapshot.reads.map((row) => ({
      message_id: row.messageId,
      user_id: row.userId,
      read_at: row.readAt,
    }));
    const pins = snapshot.pins.map((row) => ({
      message_id: row.messageId,
      pinned_by: row.pinnedBy,
      pinned_at: row.pinnedAt,
    }));

    await adminUpsert(env, 'messages', messages);
    await adminUpsert(env, 'message_reactions', reactions);
    await adminUpsert(env, 'message_reads', reads);
    await adminUpsert(env, 'message_pins', pins);

    summary.push({
      conversationId: conversation.id,
      ok: true,
      messages: messages.length,
      reactions: reactions.length,
      reads: reads.length,
      pins: pins.length,
    });
  }

  return Response.json({ ok: true, privateConversationCount: conversations.length, summary });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/__migrate-private' && request.method === 'POST') {
      try {
        return await migratePrivateChats(request, env);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Private chat migration failed.';
        return Response.json({ ok: false, error: message }, { status: 500 });
      }
    }
    return worker.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
