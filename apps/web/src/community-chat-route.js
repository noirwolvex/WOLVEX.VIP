const ROUTE_RE = /^#\/community\/([^/?#]+)$/;
let routeRoot = null;

function readCommunity(routeId) {
  try {
    const memory = window.__WOLVEX_ACTIVE_COMMUNITY__;
    if (memory && String(memory.id) === routeId) return memory;
    const raw = sessionStorage.getItem('wolvex:active-community');
    const stored = raw ? JSON.parse(raw) : null;
    if (stored && String(stored.id) === routeId) return stored;
  } catch {}
  return { id: routeId, name: 'Community', description: 'Community conversation', members: 1, image: '' };
}

function esc(value = '') {
  return String(value).replace(/[&<>\'"]/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[c]));
}

function avatar(c, large = false) {
  const cls = large ? 'ccp-avatar ccp-avatar-large' : 'ccp-avatar';
  if (c.image) return `<div class="${cls}"><img src="${esc(c.image)}" alt=""></div>`;
  return `<div class="${cls}"><span>${esc((c.name || 'C').trim().charAt(0).toUpperCase() || 'C')}</span></div>`;
}

function clearRoute() {
  routeRoot?.remove();
  routeRoot = null;
  document.documentElement.classList.remove('wolvex-chat-route-active');
  document.body.classList.remove('wolvex-chat-route-active');
  document.body.style.overflow = '';
}

function openChat(community) {
  clearRoute();
  routeRoot = document.createElement('div');
  routeRoot.id = 'wolvex-community-chat-route';
  const members = Number(community.members) || 1;
  routeRoot.innerHTML = `
    <main class="ccp-page">
      <div class="ccp-topbar">
        <button type="button" class="ccp-back">← Communities</button>
        <div class="ccp-community-title">${avatar(community)}<div><strong>${esc(community.name)}</strong><span>${members} member${members === 1 ? '' : 's'}</span></div></div>
        <div class="ccp-top-actions"><button type="button">⌕</button><button type="button">•••</button></div>
      </div>
      <div class="ccp-layout">
        <aside class="ccp-channels">
          <div class="ccp-rail-logo">W</div>
          <div class="ccp-section-head"><span>CHANNELS</span><button type="button">＋</button></div>
          <button type="button" class="ccp-channel active"><span>#</span> general</button>
          <button type="button" class="ccp-channel muted"><span>＋</span> Add channel</button>
          <div class="ccp-channel-bottom"><span>${members} MEMBER${members === 1 ? '' : 'S'}</span><span class="ccp-online"><i></i> ONLINE</span></div>
        </aside>
        <section class="ccp-chat">
          <div class="ccp-chat-head"><span class="ccp-hash">#</span><strong>general</strong><span class="ccp-topic">Community conversation</span></div>
          <div class="ccp-messages">
            <div class="ccp-welcome">${avatar(community, true)}<div><div class="ccp-kicker">WELCOME TO</div><h1>${esc(community.name)}</h1><p>${esc(community.description || 'Community conversation')}</p></div></div>
            <article class="ccp-message system"><div class="ccp-message-avatar">W</div><div class="ccp-message-body"><div class="ccp-message-meta"><strong>WOLVEX</strong><time>now</time></div><p>Welcome to ${esc(community.name)}.</p></div></article>
          </div>
          <form class="ccp-composer"><button type="button">＋</button><input placeholder="Message #general" maxlength="2000"><button type="submit">↗</button></form>
        </section>
        <aside class="ccp-members"><div class="ccp-members-head"><span>MEMBERS</span><strong>${members}</strong></div><div class="ccp-member-group"><div class="ccp-member-group-title">ONLINE — 1</div><div class="ccp-member"><span class="ccp-status"></span><div><strong>You</strong><small>@creator</small></div></div></div></aside>
      </div>
    </main>`;
  document.body.appendChild(routeRoot);
  document.documentElement.classList.add('wolvex-chat-route-active');
  document.body.classList.add('wolvex-chat-route-active');
  document.body.style.overflow = 'hidden';

  routeRoot.querySelector('.ccp-back')?.addEventListener('click', () => {
    try { sessionStorage.setItem('wolvex:return-to-communities', '1'); } catch {}
    clearRoute();
    window.location.hash = '#/home';
    setTimeout(() => document.dispatchEvent(new CustomEvent('noir:community', { detail: { action: 'create' } })), 0);
  });

  const form = routeRoot.querySelector('.ccp-composer');
  const input = routeRoot.querySelector('.ccp-composer input');
  const messages = routeRoot.querySelector('.ccp-messages');
  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = input.value.trim();
    if (!value) return;
    const article = document.createElement('article');
    article.className = 'ccp-message';
    article.innerHTML = `<div class="ccp-message-avatar">Y</div><div class="ccp-message-body"><div class="ccp-message-meta"><strong>You</strong><time>now</time></div><p>${esc(value)}</p></div>`;
    messages.appendChild(article);
    input.value = '';
    messages.scrollTop = messages.scrollHeight;
  });
}

function sync() {
  const match = window.location.hash.match(ROUTE_RE);
  if (!match) { clearRoute(); return; }
  openChat(readCommunity(decodeURIComponent(match[1])));
}

window.addEventListener('hashchange', sync);
window.addEventListener('DOMContentLoaded', sync);
sync();
