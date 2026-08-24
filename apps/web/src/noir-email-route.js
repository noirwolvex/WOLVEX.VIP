import './noir-email-route.css';
import './noir-email-viewport-fix.css';
import { supabase } from './lib/supabase';

const ROUTE = '#/email';
let mounted = null;
let isolationObserver = null;
let user = null;
let selectedId = null;
let activeFolder = 'inbox';
let mails = [];

function active() { return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`); }
function esc(value = '') { return String(value).replace(/[&<>\"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '\"':'&quot;', "'":'&#39;' }[c])); }
function initials(email = '') { return email.split('@')[0].split(/[._-]+/).filter(Boolean).slice(0, 2).map((x) => x[0]?.toUpperCase()).join('') || 'WV'; }
function timeLabel(value) { const date = new Date(value); if (Number.isNaN(date.getTime())) return ''; return date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
function icon(name) {
  const map = {
    inbox:'<path d="M4 5.5h16v13H4z"/><path d="M4 13h4l1.5 3h5L16 13h4"/>',
    star:'<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.9-5.4 2.9 1-6-4.4-4.3 6.1-.9L12 3Z"/>',
    send:'<path d="M21 3 3 10.5l7 3 3 7L21 3Z"/><path d="m10 13 11-10"/>',
    drafts:'<path d="M4 5h16v14H4z"/><path d="m7 9 5 3 5-3"/>',
    archive:'<path d="M4 6h16v3H4z"/><path d="M5.5 9h13v9h-13z"/><path d="M9 13h6"/>',
    trash:'<path d="M5 7h14"/><path d="M9 7V4h6v3"/><path d="m7 7 1 13h8l1-13"/>',
    search:'<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
    settings:'<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2.1-1.2L14 3h-4l-.5 2.7a7 7 0 0 0-2.1 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 5 12a7 7 0 0 0 .1 1.2l-2 1.5 2.3 1 2 3.4 2.3-1a7 7 0 0 0 2.1 1.2L10 21h4l.5-2.7a7 7 0 0 0 2.1-1.2l2.3 1 2.3-3.4-2-1.5A7 7 0 0 0 19 12Z"/>'
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${map[name] || ''}</svg>`;
}

function folderLabel(folder) { return ({ inbox:'INBOX', sent:'SENT', drafts:'DRAFTS', archive:'ARCHIVE', trash:'TRASH', starred:'STARRED' }[folder] || folder).toUpperCase(); }
function mailFolder(mail) {
  const mine = mail.sender_id === user?.id;
  const deleted = mine ? mail.sender_deleted : mail.recipient_deleted;
  const archived = mine ? mail.sender_archived : mail.recipient_archived;
  if (deleted) return 'trash';
  if (archived) return 'archive';
  if (mine) return 'sent';
  return 'inbox';
}
function visibleMails() { return mails.filter((mail) => mailFolder(mail) === activeFolder); }
function selectedMail() { return mails.find((mail) => mail.id === selectedId) || visibleMails()[0] || null; }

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

async function loadSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  user = data.session?.user || null;
  if (!user) { location.hash = '#/home'; return false; }
  return true;
}

async function loadMails() {
  if (!user) return;
  const { data, error } = await supabase.from('wolvex_mail_messages')
    .select('id,thread_id,sender_id,recipient_id,sender_email,recipient_email,subject,body,tag,sender_read,recipient_read,sender_deleted,recipient_deleted,sender_archived,recipient_archived,created_at,updated_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  mails = data || [];
}

async function markRead(id) {
  const mail = mails.find((item) => item.id === id);
  if (!mail || mail.recipient_id !== user?.id || mail.recipient_read) return;
  mail.recipient_read = true;
  await supabase.from('wolvex_mail_messages').update({ recipient_read: true, updated_at: new Date().toISOString() }).eq('id', id).eq('recipient_id', user.id);
}

async function sendMail(recipientEmail, subject, body) {
  const { error } = await supabase.rpc('send_wolvex_mail', {
    p_recipient_email: recipientEmail.trim(),
    p_subject: subject.trim(),
    p_body: body.trim(),
  });
  if (error) throw error;
  await loadMails();
  activeFolder = 'sent';
  selectedId = visibleMails()[0]?.id || null;
  renderShell();
}

async function moveSelected(action) {
  const mail = selectedMail();
  if (!mail || !user) return;
  const mine = mail.sender_id === user.id;
  const values = action === 'archive'
    ? (mine ? { sender_archived: true, sender_deleted: false } : { recipient_archived: true, recipient_deleted: false })
    : { ...(mine ? { sender_deleted: true, sender_archived: false } : { recipient_deleted: true, recipient_archived: false }) };
  const { error } = await supabase.from('wolvex_mail_messages').update({ ...values, updated_at: new Date().toISOString() }).eq('id', mail.id).eq(mine ? 'sender_id' : 'recipient_id', user.id);
  if (error) throw error;
  await loadMails();
  selectedId = visibleMails()[0]?.id || null;
  renderShell();
}

function renderShell() {
  if (!mounted || !user) return;
  const current = selectedMail();
  const counts = {
    inbox: mails.filter((m) => mailFolder(m) === 'inbox' && m.recipient_id === user.id && !m.recipient_read).length,
    sent: mails.filter((m) => mailFolder(m) === 'sent').length,
    drafts: 0,
    archive: mails.filter((m) => mailFolder(m) === 'archive').length,
    trash: mails.filter((m) => mailFolder(m) === 'trash').length,
    starred: 0,
  };
  const list = visibleMails();
  const sender = current ? (current.sender_id === user.id ? `You · ${current.sender_email}` : current.sender_email) : 'WOLVEX MAIL';
  const recipient = current?.recipient_email || '';

  mounted.innerHTML = `
    <div class="wem-shell">
      <aside class="wem-sidebar">
        <div class="wem-brand"><span class="wem-mark">W</span><div><strong>WOLVEX<span>.VIP</span></strong><small>PRIVATE MAIL</small></div></div>
        <button class="wem-compose" data-compose><span>＋</span> COMPOSE</button>
        <nav class="wem-folders">
          ${[['inbox','INBOX','inbox'],['starred','STARRED','star'],['sent','SENT','send'],['drafts','DRAFTS','drafts'],['archive','ARCHIVE','archive'],['trash','TRASH','trash']].map(([id,label,ico]) => `<button class="wem-folder ${id === activeFolder ? 'active' : ''}" data-folder="${id}">${icon(ico)}<span>${label}</span>${counts[id] ? `<b>${counts[id]}</b>` : ''}</button>`).join('')}
        </nav>
        <div class="wem-sidebar-foot"><button class="wem-mini"><span class="wem-avatar">${esc(initials(user.email))}</span><span><strong>${esc(user.email)}</strong><small>ACCOUNT EMAIL</small></span></button><button class="wem-icon-btn" title="Settings">${icon('settings')}</button></div>
      </aside>
      <section class="wem-list-pane">
        <header class="wem-topbar"><div><span class="wem-kicker">WOLVEX / COMMUNICATION</span><h1>MAIL</h1></div><div class="wem-top-actions"><label class="wem-search">${icon('search')}<input data-search placeholder="Search mail" /></label><button class="wem-icon-btn" title="Settings">${icon('settings')}</button></div></header>
        <div class="wem-list-head"><span>${folderLabel(activeFolder)}</span><small>${list.length} MESSAGE${list.length === 1 ? '' : 'S'}</small></div>
        <div class="wem-messages">${list.length ? list.map((mail) => { const other = mail.sender_id === user.id ? mail.recipient_email : mail.sender_email; const unread = mail.recipient_id === user.id ? !mail.recipient_read : false; return `<button class="wem-mail ${mail.id === current?.id ? 'selected' : ''} ${unread ? 'unread' : ''}" data-mail="${mail.id}"><span class="wem-mail-avatar">${esc(initials(other))}</span><span class="wem-mail-main"><span class="wem-mail-row"><strong>${esc(other)}</strong><time>${esc(timeLabel(mail.created_at))}</time></span><span class="wem-mail-subject">${esc(mail.subject || '(NO SUBJECT)')}</span><span class="wem-mail-preview">${esc((mail.body || '').slice(0, 120))}</span></span><span class="wem-tag">${esc(mail.tag || 'MAIL')}</span></button>`; }).join('') : '<div class="wem-empty">NO MESSAGES IN THIS FOLDER</div>'}</div>
      </section>
      <section class="wem-reader">
        ${current ? `<header class="wem-reader-head"><div><span>${esc(folderLabel(mailFolder(current)))} · ${esc(current.sender_id === user.id ? 'SENT' : 'INBOX')}</span><h2>${esc(current.subject || '(NO SUBJECT)')}</h2></div><div class="wem-reader-actions"><button data-reply>REPLY</button>${mailFolder(current) !== 'archive' ? '<button data-archive-mail>ARCHIVE</button>' : ''}${mailFolder(current) !== 'trash' ? '<button data-delete-mail>DELETE</button>' : ''}</div></header><div class="wem-sender"><span class="wem-large-avatar">${esc(initials(current.sender_email))}</span><div><strong>${esc(sender)}</strong><span>TO · ${esc(recipient)}</span></div><time>${esc(timeLabel(current.created_at))}</time></div><article class="wem-body">${esc(current.body || '').split('\n').map((line) => line ? `<p>${line}</p>` : '<br>').join('')}</article><div class="wem-secure"><span class="wem-secure-dot"></span> WOLVEX PRIVATE CHANNEL <span>•</span> ACCOUNT VERIFIED</div>` : '<div class="wem-empty">SELECT A MESSAGE</div>'}
      </section>
    </div>
    <div class="wem-compose-modal" data-modal hidden><div class="wem-modal-card"><div class="wem-modal-head"><strong>NEW MESSAGE</strong><button data-close>×</button></div><label>TO<input data-to placeholder="recipient@wolvex.vip"></label><label>SUBJECT<input data-subject placeholder="Subject"></label><label>MESSAGE<textarea data-body rows="8" placeholder="Write your message..."></textarea></label><div class="wem-modal-actions"><button data-close>DISCARD</button><button class="primary" data-send>SEND</button></div></div></div>`;

  const search = mounted.querySelector('[data-search]');
  search?.addEventListener('input', (event) => { const q = event.target.value.toLowerCase().trim(); mounted.querySelectorAll('[data-mail]').forEach((button) => { button.hidden = q && !button.textContent.toLowerCase().includes(q); }); });
  mounted.querySelectorAll('[data-folder]').forEach((button) => button.addEventListener('click', () => { activeFolder = button.dataset.folder; selectedId = visibleMails()[0]?.id || null; renderShell(); }));
  mounted.querySelectorAll('[data-mail]').forEach((button) => button.addEventListener('click', async () => { selectedId = button.dataset.mail; try { await markRead(selectedId); } catch {} renderShell(); }));
  mounted.querySelector('[data-compose]')?.addEventListener('click', () => { mounted.querySelector('[data-modal]').hidden = false; mounted.querySelector('[data-to]')?.focus(); });
  mounted.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => { mounted.querySelector('[data-modal]').hidden = true; }));
  mounted.querySelector('[data-send]')?.addEventListener('click', async () => {
    const modal = mounted.querySelector('[data-modal]'); const to = mounted.querySelector('[data-to]').value; const subject = mounted.querySelector('[data-subject]').value; const body = mounted.querySelector('[data-body]').value; const button = mounted.querySelector('[data-send]');
    if (!to.trim() || !body.trim()) return;
    button.disabled = true; button.textContent = 'SENDING…';
    try { await sendMail(to, subject, body); modal.hidden = true; toast('MESSAGE SENT'); } catch (error) { toast(error?.message || 'MESSAGE FAILED'); } finally { button.disabled = false; button.textContent = 'SEND'; }
  });
  mounted.querySelector('[data-reply]')?.addEventListener('click', () => { const modal = mounted.querySelector('[data-modal]'); modal.hidden = false; const mail = selectedMail(); if (mail) { modal.querySelector('[data-to]').value = mail.sender_id === user.id ? mail.recipient_email : mail.sender_email; modal.querySelector('[data-subject]').value = (mail.subject || '').startsWith('Re:') ? mail.subject : `Re: ${mail.subject || ''}`; } });
  mounted.querySelector('[data-archive-mail]')?.addEventListener('click', async () => { try { await moveSelected('archive'); toast('MESSAGE ARCHIVED'); } catch (error) { toast(error?.message || 'ARCHIVE FAILED'); } });
  mounted.querySelector('[data-delete-mail]')?.addEventListener('click', async () => { try { await moveSelected('trash'); toast('MESSAGE MOVED TO TRASH'); } catch (error) { toast(error?.message || 'DELETE FAILED'); } });
}

function toast(message) { const node = document.createElement('div'); node.className = 'wem-toast'; node.textContent = message; document.body.appendChild(node); setTimeout(() => node.remove(), 1800); }

async function render() {
  if (!active()) { mounted?.remove(); mounted = null; setAppIsolation(false); return; }
  setAppIsolation(true);
  try {
    if (!(await loadSession())) return;
    await loadMails();
    mounted?.remove();
    mounted = document.createElement('main');
    mounted.id = 'wolvex-email-page';
    document.body.appendChild(mounted);
    selectedId = selectedId || visibleMails()[0]?.id || null;
    renderShell();
  } catch (error) {
    mounted?.remove();
    mounted = document.createElement('main');
    mounted.id = 'wolvex-email-page';
    mounted.innerHTML = `<div class="wem-empty">UNABLE TO LOAD WOLVEX MAIL<br><small>${esc(error?.message || 'Please refresh and try again.')}</small></div>`;
    document.body.appendChild(mounted);
  }
}

window.addEventListener('hashchange', () => { void render(); });
document.addEventListener('DOMContentLoaded', () => { void render(); }, { once: true });
void render();