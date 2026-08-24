import './noir-email-route.css';
import './noir-email-viewport-fix.css';

const ROUTE = '#/email';
let mounted = null;
let activeFolder = 'inbox';
let selectedId = 'e1';
let isolationObserver = null;

const MAILS = [
  { id: 'e1', folder: 'inbox', sender: 'NOIR WOLVEX', email: 'system@wolvex.vip', subject: 'Welcome to your WOLVEX inbox', preview: 'Your private communication space is ready. Explore the new WOLVEX mail experience.', time: '08:42', unread: true, tag: 'SYSTEM', body: 'Welcome to WOLVEX MAIL.\n\nThis is your private communication workspace inside the WOLVEX universe. The mailbox is currently a front-end experience, ready for future account and delivery integrations.\n\n— NOIR WOLVEX' },
  { id: 'e2', folder: 'inbox', sender: 'Mira Studio', email: 'hello@mirastudio.example', subject: 'Project direction', preview: 'The second direction is looking strong. I attached the latest notes.', time: 'Yesterday', unread: true, tag: 'PROJECT', body: 'The second direction is looking strong. I attached the latest notes.\n\nLet’s keep the visual language minimal and cinematic.' },
  { id: 'e3', folder: 'inbox', sender: 'Aster Labs', email: 'team@aster.example', subject: 'Prototype review', preview: 'A few details are ready for your review before the next pass.', time: 'Mon', unread: false, tag: 'REVIEW', body: 'A few details are ready for your review before the next pass.' },
  { id: 'e4', folder: 'sent', sender: 'You', email: 'noir@wolvex.vip', subject: 'Re: Prototype review', preview: 'Looks good. I will send the next version shortly.', time: 'Mon', unread: false, tag: 'SENT', body: 'Looks good. I will send the next version shortly.' },
  { id: 'e5', folder: 'drafts', sender: 'You', email: 'noir@wolvex.vip', subject: 'New WOLVEX concept', preview: 'A private draft waiting for you to continue.', time: 'Sun', unread: false, tag: 'DRAFT', body: 'A private draft waiting for you to continue.' },
  { id: 'e6', folder: 'archive', sender: 'Archive', email: 'archive@wolvex.vip', subject: 'Old workspace note', preview: 'Archived communication remains available here.', time: 'Aug 18', unread: false, tag: 'ARCHIVE', body: 'Archived communication remains available here.' },
];

function active() { return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`); }
function mailFolder(id) { return MAILS.filter((mail) => mail.folder === id); }
function currentMail() { return MAILS.find((mail) => mail.id === selectedId) || mailFolder(activeFolder)[0] || MAILS[0]; }
function esc(value = '') { return String(value).replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c])); }

function setAppIsolation(enabled) {
  const root = document.getElementById('root');
  if (enabled) {
    if (root) { root.dataset.wolvexEmailRootHidden = 'true'; root.style.setProperty('display', 'none', 'important'); }
    document.documentElement.style.overflow = 'hidden';
    document.body.dataset.wolvexEmailActive = 'true';
    if (!isolationObserver) {
      isolationObserver = new MutationObserver(() => {
        if (!active()) return;
        const currentRoot = document.getElementById('root');
        if (currentRoot && currentRoot.style.display !== 'none') currentRoot.style.setProperty('display', 'none', 'important');
        if (!document.getElementById('wolvex-email-page') && document.body) render();
      });
      isolationObserver.observe(document.body, { childList: true, subtree: true });
    }
  } else {
    isolationObserver?.disconnect();
    isolationObserver = null;
    if (root?.dataset.wolvexEmailRootHidden === 'true') {
      root.style.removeProperty('display');
      delete root.dataset.wolvexEmailRootHidden;
    }
    document.documentElement.style.overflow = '';
    delete document.body.dataset.wolvexEmailActive;
  }
}

function icon(name) {
  const map = {
    inbox: '<path d="M4 5.5h16v13H4z"/><path d="M4 13h4l1.5 3h5L16 13h4"/>',
    star: '<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.9-5.4 2.9 1-6-4.4-4.3 6.1-.9L12 3Z"/>',
    send: '<path d="M21 3 3 10.5l7 3 3 7L21 3Z"/><path d="m10 13 11-10"/>',
    drafts: '<path d="M4 5h16v14H4z"/><path d="m7 9 5 3 5-3"/>',
    archive: '<path d="M4 6h16v3H4z"/><path d="M5.5 9h13v9h-13z"/><path d="M9 13h6"/>',
    trash: '<path d="M5 7h14"/><path d="M9 7V4h6v3"/><path d="m7 7 1 13h8l1-13"/>',
    search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2.1-1.2L14 3h-4l-.5 2.7a7 7 0 0 0-2.1 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 5 12a7 7 0 0 0 .1 1.2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2.1-1.2L10 21h4l.5-2.7a7 7 0 0 0 2.1-1.2l2.3 1 2-3.4-2-1.5A7 7 0 0 0 19 12Z"/>'
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${map[name] || ''}</svg>`;
}

function render() {
  if (!active()) {
    mounted?.remove();
    mounted = null;
    setAppIsolation(false);
    return;
  }
  setAppIsolation(true);
  mounted?.remove();
  const current = currentMail();
  const folders = [
    ['inbox', 'INBOX', mailFolder('inbox').filter((x) => x.unread).length],
    ['starred', 'STARRED', 0], ['sent', 'SENT', mailFolder('sent').length], ['drafts', 'DRAFTS', mailFolder('drafts').length], ['archive', 'ARCHIVE', mailFolder('archive').length], ['trash', 'TRASH', 0],
  ];
  const list = activeFolder === 'starred' || activeFolder === 'trash' ? [] : mailFolder(activeFolder);
  mounted = document.createElement('main');
  mounted.id = 'wolvex-email-page';
  mounted.innerHTML = `
    <div class="wem-shell">
      <aside class="wem-sidebar"><div class="wem-brand"><span class="wem-mark">W</span><div><strong>WOLVEX<span>.VIP</span></strong><small>PRIVATE MAIL</small></div></div><button class="wem-compose" data-compose><span>＋</span> COMPOSE</button><nav class="wem-folders">${folders.map(([id, label, count]) => `<button class="wem-folder ${id === activeFolder ? 'active' : ''}" data-folder="${id}">${icon(id === 'inbox' ? 'inbox' : id === 'sent' ? 'send' : id === 'drafts' ? 'drafts' : id === 'archive' ? 'archive' : 'star')}<span>${label}</span>${count ? `<b>${count}</b>` : ''}</button>`).join('')}</nav><div class="wem-sidebar-foot"><button class="wem-mini"><span class="wem-avatar">NW</span><span><strong>NOIR WOLVEX</strong><small>PRIVATE ACCOUNT</small></span></button><button class="wem-icon-btn" title="Settings">${icon('settings')}</button></div></aside>
      <section class="wem-list-pane"><header class="wem-topbar"><div><span class="wem-kicker">WOLVEX / COMMUNICATION</span><h1>MAIL</h1></div><div class="wem-top-actions"><label class="wem-search">${icon('search')}<input data-search placeholder="Search mail" /></label><button class="wem-icon-btn" title="Settings">${icon('settings')}</button></div></header><div class="wem-list-head"><span>${activeFolder.toUpperCase()}</span><small>${list.length || 0} MESSAGE${list.length === 1 ? '' : 'S'}</small></div><div class="wem-messages">${list.length ? list.map((mail) => `<button class="wem-mail ${mail.id === current.id ? 'selected' : ''} ${mail.unread ? 'unread' : ''}" data-mail="${mail.id}"><span class="wem-mail-avatar">${esc(mail.sender.split(' ').map((x) => x[0]).join('').slice(0,2))}</span><span class="wem-mail-main"><span class="wem-mail-row"><strong>${esc(mail.sender)}</strong><time>${esc(mail.time)}</time></span><span class="wem-mail-subject">${esc(mail.subject)}</span><span class="wem-mail-preview">${esc(mail.preview)}</span></span><span class="wem-tag">${esc(mail.tag)}</span></button>`).join('') : '<div class="wem-empty">NO MESSAGES IN THIS FOLDER</div>'}</div></section>
      <section class="wem-reader"><header class="wem-reader-head"><div><span>${esc(current.tag)}</span><h2>${esc(current.subject)}</h2></div><div class="wem-reader-actions"><button data-reply>REPLY</button><button data-archive-mail>ARCHIVE</button><button data-delete-mail>DELETE</button></div></header><div class="wem-sender"><span class="wem-large-avatar">${esc(current.sender.split(' ').map((x) => x[0]).join('').slice(0,2))}</span><div><strong>${esc(current.sender)}</strong><span>${esc(current.email)}</span></div><time>${esc(current.time)}</time></div><article class="wem-body">${esc(current.body).split('\n').map((line) => line ? `<p>${line}</p>` : '<br>').join('')}</article><div class="wem-secure"><span class="wem-secure-dot"></span> WOLVEX PRIVATE CHANNEL <span>•</span> END-TO-END READY</div></section>
    </div>
    <div class="wem-compose-modal" data-modal hidden><div class="wem-modal-card"><div class="wem-modal-head"><strong>NEW MESSAGE</strong><button data-close>×</button></div><label>TO<input data-to placeholder="recipient@example.com"></label><label>SUBJECT<input data-subject placeholder="Subject"></label><label>MESSAGE<textarea data-body rows="8" placeholder="Write your message..."></textarea></label><div class="wem-modal-actions"><button data-close>DISCARD</button><button class="primary" data-send>SEND</button></div></div></div>`;
  document.body.appendChild(mounted);
  bind();
}

function bind() {
  mounted.querySelectorAll('[data-folder]').forEach((button) => button.addEventListener('click', () => { activeFolder = button.dataset.folder; const first = activeFolder === 'starred' || activeFolder === 'trash' ? null : mailFolder(activeFolder)[0]; if (first) selectedId = first.id; render(); }));
  mounted.querySelectorAll('[data-mail]').forEach((button) => button.addEventListener('click', () => { selectedId = button.dataset.mail; render(); }));
  mounted.querySelector('[data-compose]')?.addEventListener('click', () => { mounted.querySelector('[data-modal]').hidden = false; });
  mounted.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => { mounted.querySelector('[data-modal]').hidden = true; }));
  mounted.querySelector('[data-send]')?.addEventListener('click', () => { mounted.querySelector('[data-modal]').hidden = true; toast('MESSAGE QUEUED'); });
  mounted.querySelector('[data-reply]')?.addEventListener('click', () => { mounted.querySelector('[data-modal]').hidden = false; });
  mounted.querySelector('[data-archive-mail]')?.addEventListener('click', () => toast('MESSAGE ARCHIVED'));
  mounted.querySelector('[data-delete-mail]')?.addEventListener('click', () => toast('MESSAGE MOVED TO TRASH'));
  mounted.querySelector('[data-search]')?.addEventListener('input', (event) => { const q = event.target.value.toLowerCase().trim(); mounted.querySelectorAll('[data-mail]').forEach((button) => { button.hidden = q && !button.textContent.toLowerCase().includes(q); }); });
}

function toast(message) { const node = document.createElement('div'); node.className = 'wem-toast'; node.textContent = message; document.body.appendChild(node); setTimeout(() => node.remove(), 1800); }

window.addEventListener('hashchange', render);
document.addEventListener('DOMContentLoaded', render, { once: true });
render();
