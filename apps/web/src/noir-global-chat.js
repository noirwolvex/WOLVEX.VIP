import { supabase } from './lib/supabase';
import './noir-global-chat.css';

const GLOBAL_CONVERSATION_ID = '00000000-0000-0000-0000-000000000001';
const CHAT_URL = import.meta.env.VITE_CHAT_URL || 'ws://localhost:8787';

// Normalize the browser-side WebSocket authentication format used by the chat UI.
// The Worker accepts the token as a second protocol and returns the short `bearer`
// protocol, avoiding the use of a JWT as the selected WebSocket subprotocol.
const NativeWebSocket = window.WebSocket;
class WOLVEXWebSocket extends NativeWebSocket {
  constructor(url, protocols) {
    let normalized = protocols;
    if (Array.isArray(protocols) && protocols.length === 1 && String(protocols[0]).startsWith('wolvex-bearer.')) {
      normalized = ['bearer', String(protocols[0]).slice('wolvex-bearer.'.length)];
    }
    super(url, normalized);
  }
}
for (const name of ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED']) {
  Object.defineProperty(WOLVEXWebSocket, name, { value: NativeWebSocket[name], enumerable: true });
}
window.WebSocket = WOLVEXWebSocket;

let mountedPage = null;
let host = null;
let socket = null;
let observer = null;
let messages = [];
let connected = false;
let reconnectTimer = null;
let reconnectCount = 0;

const safe = (value = '') => String(value ?? '');
const formatTime = (value) => new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const isMine = (message, user) => message?.senderId === user?.id;

function closeSocket() {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = null;
  if (socket) {
    try { socket.close(1000, 'page closed'); } catch {}
  }
  socket = null;
  connected = false;
}

function setStatus(text, tone = 'idle') {
  const badge = host?.querySelector('[data-global-chat-status]');
  if (!badge) return;
  badge.textContent = text;
  badge.dataset.tone = tone;
}

function renderMessages(user) {
  const body = host?.querySelector('[data-global-chat-body]');
  if (!body) return;
  body.replaceChildren();
  if (!messages.length) {
    const empty = document.createElement('div');
    empty.className = 'noir-global-empty';
    empty.textContent = 'No one has spoken here yet. Start the first conversation.';
    body.appendChild(empty);
    return;
  }
  for (const message of messages) {
    const row = document.createElement('article');
    row.className = `noir-global-message${isMine(message, user) ? ' mine' : ''}`;

    const avatar = document.createElement('div');
    avatar.className = 'noir-global-avatar';
    avatar.textContent = safe(message.senderName || 'W')[0]?.toUpperCase() || 'W';

    const main = document.createElement('div');
    main.className = 'noir-global-message-main';

    const meta = document.createElement('div');
    meta.className = 'noir-global-message-meta';
    const name = document.createElement('strong');
    name.textContent = safe(message.senderName || 'WOLVEX member');
    const time = document.createElement('time');
    time.textContent = formatTime(message.createdAt);
    meta.append(name, time);

    const content = document.createElement('p');
    content.textContent = message.deletedAt ? 'Message deleted' : safe(message.content);

    main.append(meta, content);
    row.append(avatar, main);
    body.appendChild(row);
  }
  body.scrollTop = body.scrollHeight;
}

function renderOnline(count) {
  const el = host?.querySelector('[data-global-online]');
  if (el) el.textContent = `${count} online`;
}

function connect(user, token) {
  closeSocket();
  const base = CHAT_URL.replace(/^http/, 'ws').replace(/\/$/, '');
  const next = new WebSocket(`${base}/ws/${encodeURIComponent(GLOBAL_CONVERSATION_ID)}`, [`wolvex-bearer.${token}`]);
  socket = next;
  setStatus('CONNECTING', 'connecting');

  next.onopen = () => {
    connected = true;
    reconnectCount = 0;
    setStatus('LIVE', 'live');
    try { next.send(JSON.stringify({ type: 'ping' })); } catch {}
  };

  next.onmessage = (event) => {
    try {
      const payload = JSON.parse(event.data);
      if (payload.type === 'history') {
        messages = payload.messages || [];
        renderMessages(user);
      } else if (payload.type === 'message' && payload.message) {
        if (!messages.some((item) => item.id === payload.message.id)) messages = [...messages, payload.message];
        renderMessages(user);
      } else if (payload.type === 'presence') {
        renderOnline((payload.onlineUserIds || []).length);
      } else if (payload.type === 'error') {
        setStatus('ERROR', 'error');
      }
    } catch {
      setStatus('ERROR', 'error');
    }
  };

  next.onerror = () => {
    connected = false;
    setStatus('OFFLINE', 'error');
  };

  next.onclose = (event) => {
    connected = false;
    socket = null;
    if (!mountedPage) return;
    if (event.code === 1000) return;
    if (reconnectCount < 5) {
      reconnectCount += 1;
      setStatus(`RECONNECTING ${reconnectCount}/5`, 'connecting');
      reconnectTimer = setTimeout(() => connect(user, token), Math.min(1200 * reconnectCount, 5000));
    } else {
      setStatus('OFFLINE', 'error');
    }
  };
}

function mountChat(page, user, token) {
  if (page.querySelector('[data-noir-global-chat]')) return;
  const grid = page.querySelector('.noir-wolvex-grid');
  if (!grid) return;

  const section = document.createElement('section');
  section.className = 'noir-global-chat';
  section.dataset.noirGlobalChat = 'true';
  section.innerHTML = `
    <div class="noir-global-head">
      <div>
        <p class="dashboard-kicker">NOIR / COMMUNITY</p>
        <h2>Global <em>Chat</em></h2>
        <p>Every authenticated WOLVEX member can join this conversation.</p>
      </div>
      <div class="noir-global-head-status">
        <span class="noir-global-live-dot"></span>
        <span data-global-online>0 online</span>
        <span class="noir-global-status" data-global-chat-status>CONNECTING</span>
      </div>
    </div>
    <div class="noir-global-shell">
      <div class="noir-global-body" data-global-chat-body></div>
      <form class="noir-global-compose" data-global-compose>
        <input data-global-input maxlength="5000" autocomplete="off" placeholder="Talk with the WOLVEX community…" />
        <button type="submit">Send</button>
      </form>
    </div>
  `;

  const form = section.querySelector('[data-global-compose]');
  const input = section.querySelector('[data-global-input]');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const content = input.value.trim();
    if (!content || !socket || socket.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({ type: 'message', content }));
    input.value = '';
  });

  page.appendChild(section);
  host = section;
  mountedPage = page;
  renderMessages(user);
  connect(user, token);
}

async function sync() {
  const page = document.querySelector('.noir-wolvex-page');
  if (!page) {
    if (mountedPage) {
      closeSocket();
      mountedPage = null;
      host = null;
      messages = [];
    }
    return;
  }
  if (mountedPage === page) return;
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) return;
  mountChat(page, data.session.user, data.session.access_token);
}

observer = new MutationObserver(() => { void sync(); });
observer.observe(document.body, { childList: true, subtree: true });
void sync();

window.addEventListener('beforeunload', closeSocket);
