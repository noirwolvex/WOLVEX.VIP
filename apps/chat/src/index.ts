import { DurableObject } from "cloudflare:workers";
import { createRemoteJWKSet, jwtVerify } from "jose";

const SUPABASE_URL = "https://qdxrvzvizqtpmasajvza.supabase.co";
const SUPABASE_ISSUER = `${SUPABASE_URL}/auth/v1`;
const SUPABASE_JWKS = createRemoteJWKSet(
	new URL(`${SUPABASE_ISSUER}/.well-known/jwks.json`),
);

type AuthenticatedUser = {
	id: string;
	email?: string;
};

type IncomingMessage =
	| {
			type: "message";
			content: string;
	  }
	| {
			type: "ping";
	  };

type StoredMessage = {
	id: string;
	conversationId: string;
	senderId: string;
	content: string;
	createdAt: string;
};

function getBearerToken(request: Request): string | null {
	const authorization = request.headers.get("Authorization");

	if (authorization?.startsWith("Bearer ")) {
		return authorization.slice("Bearer ".length).trim();
	}

	// Browser WebSocket fallback:
	// new WebSocket(url, ["bearer", accessToken])
	const protocolHeader = request.headers.get("Sec-WebSocket-Protocol");

	if (!protocolHeader) return null;

	const protocols = protocolHeader
		.split(",")
		.map((value) => value.trim())
		.filter(Boolean);

	const token = protocols.find(
		(value) => value !== "bearer" && value.length > 40,
	);

	return token ?? null;
}

async function authenticate(
  request: Request,
  env: Env,
): Promise<AuthenticatedUser | null> {
  const token = getBearerToken(request);

  if (!token) return null;

  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) return null;

  const user = (await response.json()) as {
    id?: string;
    email?: string;
  };

  if (!user.id) return null;

  return {
    id: user.id,
    email: user.email,
  };
}

async function isConversationMember(
  conversationId: string,
  accessToken: string,
  env: Env,
): Promise<boolean> {
  const url = new URL(`${SUPABASE_URL}/rest/v1/conversation_members`);

  url.searchParams.set("select", "conversation_id,user_id");
  url.searchParams.set(
    "conversation_id",
    `eq.${conversationId}`,
  );

  const response = await fetch(url, {
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) return false;

  const rows = (await response.json()) as Array<{
    conversation_id: string;
    user_id: string;
  }>;

  return rows.length > 0;
}

export class MyDurableObject extends DurableObject<Env> {
	private initialize() {
		this.ctx.storage.sql.exec(`
			CREATE TABLE IF NOT EXISTS messages (
				id TEXT PRIMARY KEY,
				conversation_id TEXT NOT NULL,
				sender_id TEXT NOT NULL,
				content TEXT NOT NULL,
				created_at TEXT NOT NULL
			);

			CREATE INDEX IF NOT EXISTS idx_messages_created_at
			ON messages(created_at);
		`);
	}

	async fetch(request: Request): Promise<Response> {
		this.initialize();

		if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
			return Response.json({
				ok: true,
				service: "WOLVEX Chat Durable Object",
			});
		}

		const userId = request.headers.get("X-Wolvex-User-Id");

		if (!userId) {
			return new Response("Unauthorized", { status: 401 });
		}

		const webSocketPair = new WebSocketPair();
		const [client, server] = Object.values(webSocketPair);

		this.ctx.acceptWebSocket(server);

		server.serializeAttachment({
			userId,
			connectedAt: new Date().toISOString(),
		});

		server.send(
			JSON.stringify({
				type: "history",
				messages: this.getHistory(),
			}),
		);

		return new Response(null, {
			status: 101,
			webSocket: client,
			headers: {
				"Sec-WebSocket-Protocol": "bearer",
			},
		});
	}

	webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
		try {
			const raw =
				typeof message === "string"
					? message
					: new TextDecoder().decode(message);

			const payload = JSON.parse(raw) as IncomingMessage;

			if (payload.type === "ping") {
				ws.send(JSON.stringify({ type: "pong" }));
				return;
			}

			if (payload.type !== "message") {
				ws.send(
					JSON.stringify({
						type: "error",
						message: "Unsupported message type.",
					}),
				);
				return;
			}

			const content = payload.content.trim();

			if (!content) {
				ws.send(
					JSON.stringify({
						type: "error",
						message: "Message cannot be empty.",
					}),
				);
				return;
			}

			const attachment = ws.deserializeAttachment() as
				| { userId: string }
				| null;

			if (!attachment?.userId) {
				ws.send(
					JSON.stringify({
						type: "error",
						message: "Unauthorized WebSocket.",
					}),
				);
				return;
			}

			const chatMessage: StoredMessage = {
				id: crypto.randomUUID(),
				conversationId: this.ctx.id.toString(),
				senderId: attachment.userId,
				content,
				createdAt: new Date().toISOString(),
			};

			this.ctx.storage.sql.exec(
				`INSERT INTO messages
				(id, conversation_id, sender_id, content, created_at)
				VALUES (?, ?, ?, ?, ?)`,
				chatMessage.id,
				chatMessage.conversationId,
				chatMessage.senderId,
				chatMessage.content,
				chatMessage.createdAt,
			);

			const outgoing = JSON.stringify({
				type: "message",
				message: chatMessage,
			});

			for (const socket of this.ctx.getWebSockets()) {
				try {
					socket.send(outgoing);
				} catch {
					// Ignore disconnected clients.
				}
			}
		} catch {
			ws.send(
				JSON.stringify({
					type: "error",
					message: "Invalid WebSocket payload.",
				}),
			);
		}
	}

	webSocketClose(ws: WebSocket) {
		try {
			ws.close();
		} catch {
			// Ignore already closed sockets.
		}
	}

	webSocketError(ws: WebSocket) {
		try {
			ws.close();
		} catch {
			// Ignore already closed sockets.
		}
	}

	private getHistory(): StoredMessage[] {
		const result = this.ctx.storage.sql.exec<StoredMessage>(
			`SELECT
				id,
				conversation_id AS conversationId,
				sender_id AS senderId,
				content,
				created_at AS createdAt
			FROM messages
			ORDER BY created_at ASC
			LIMIT 500`,
		);

		return result.toArray();
	}
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname === "/health") {
			return Response.json({
				ok: true,
				service: "WOLVEX Chat Worker",
				auth: "Supabase JWT",
			});
		}

		const match = url.pathname.match(/^\/ws\/([^/]+)$/);

		if (!match) {
			return Response.json(
				{
					ok: false,
					message: "Use /ws/:conversationId",
				},
				{ status: 404 },
			);
		}

		const conversationId = decodeURIComponent(match[1]);

		if (!conversationId) {
			return Response.json(
				{ error: "conversationId is required" },
				{ status: 400 },
			);
		}

		const token = getBearerToken(request);

		if (!token) {
			return new Response("Missing Supabase access token", {
				status: 401,
			});
		}

		const user = await authenticate(request, env);

		if (!user) {
			return new Response("Invalid or expired Supabase token", {
				status: 401,
			});
		}

		const allowed = await isConversationMember(
			conversationId,
			token,
			env,
		);

		if (!allowed) {
			return new Response("You are not a member of this conversation", {
				status: 403,
			});
		}

		const id = env.MY_DURABLE_OBJECT.idFromName(conversationId);
		const stub = env.MY_DURABLE_OBJECT.get(id);

		const forwardedHeaders = new Headers(request.headers);
		forwardedHeaders.set("X-Wolvex-User-Id", user.id);

		const forwardedRequest = new Request(request, {
			headers: forwardedHeaders,
		});

		return stub.fetch(forwardedRequest);
	},
} satisfies ExportedHandler<Env>;