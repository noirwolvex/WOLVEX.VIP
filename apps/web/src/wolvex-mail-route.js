import './wolvex-mail-page.css';
import { supabase } from './lib/supabase';

const ROUTE = '#/email';
const FOLDERS = ['inbox', 'starred', 'sent', 'drafts', 'archive', 'trash'];
const LABELS = { inbox: 'INBOX', starred: 'STARRED', sent: 'SENT', drafts: 'DRAFTS', archive: 'ARCHIVE', trash: 'TRASH' };
let page = null;
let rootHidden = false;
let observer = null;
let user = null;
let messages = [];
let activeFolder = 'inbox';
let selectedId = null;
let draftId = null;
let searchText = '';
let readerOpen = false;

const active = () => location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
const esc = (v = '') => String(v).replace(/[&<>\"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;' }[c]));
const initials = (email = '') => (email.split('@')[0].split(/[._-]+/).filter(Boolean).slice(0, 2).map(x => x[0]?.toUpperCase() || '').join('') || 'WV');
const time = value => { const d = new Date(value); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); };
const own = m => m?.sender_id === user?.id;
const starred = m => !!m && (own(m) ? !!m.sender_starred : !!m.recipient_starred);
const draft = m => !!m && own(m) && !!m.sender_draft;
const otherEmail = m => own(m) ? (m.recipient_email || 'DRAFT') : m.sender_email;
const selected = () => messages.find(m => m.id === selectedId) || visible()[0] || null;

function icon(name) {
  const paths = {
    home: '<path d="m4 10 8-7 8 7v10H4z"/><path d="M9 20v-6h6v6"/>',
    inbox: '<path d="M4 5.5h16v13H4z"/><path d="M4 13h4l1.5 3h5L16 13h4"/>',
    star: '<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.9-5.4 2.9 1-6-4.4-4.3 6.1-.9L12 3Z"/>',
    sent: '<path d="M21 3 3 10.5l7 3 3 7L21 3Z"/><path d="m10 13 11-10"/>',
    draft: '<path d="M4 5h16v14H4z"/><path d="m7 9 5 3 5-3"/>',
    archive: '<path d="M4 6h16v3H4z"/><path d="M5.5 9h13v9h-13z"/><path d="M9 13h6"/>',
    trash: '<path d="M5 7h14"/><path d="M9 7V4h6v3"/><path d="m7 7 1 13h8l1-13"/>',
    search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ''}</svg>`;
}

function hideRoot(hide) {
  const root = document.getElementById('root');
  if (hide && root) root.style.setProperty('display', 'none', 'important');
  if (!hide && root) root.style.removeProperty('display');
  document.documentElement.style.overflow = hide ? 'hidden' : '';
  rootHidden = hide;
}

async function sessionUser() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session?.user || null;
}

async function loadMessages() {
  const { data, error } = await supabase
    .from('wolvex_mail_messages')
    .select('id,thread_id,sender_id,recipient_id,sender_email,recipient_email,subject,body,tag,sender_read,recipient_read,sender_starred,recipient_starred,sender_archived,recipient_archived,sender_deleted,recipient_deleted,sender_draft,recipient_draft,created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  messages = data || [];
}

function folderOf(m) {
  if (own(m) && m.sender_deleted || !own(m) && m.recipient_deleted) return 'trash';
  if (own(m) && m.sender_draft) return 'drafts';
  if (own(m) && m.sender_archived || !own(m) && m.recipient_archived) return 'archive';
  return own(m) ? 'sent' : 'inbox';
}

function visible() {
  let list = messages.filter(m => {
    if (activeFolder === 'starred') return starred(m) && !(own(m) ? m.sender_deleted : m.recipient_deleted);
    return folderOf(m) === activeFolder;
  });
  if (searchText) {
    const q = searchText.toLowerCase();
    list = list.filter(m => `${m.sender_email || ''} ${m.recipient_email || ''} ${m.subject || ''} ${m.body || ''}`.toLowerCase().includes(q));
  }
  return list;
}

function counts() {
  return {
    inbox: messages.filter(m => !own(m) && !m.recipient_read && !m.recipient_deleted && !m.recipient_archived && !m.recipient_draft).length,
    starred: messages.filter(starred).length,
    sent: messages.filter(m => own(m) && !m.sender_deleted && !m.sender_archived && !m.sender_draft).length,
    drafts: messages.filter(m => own(m) && m.sender_draft && !m.sender_deleted).length,
    archive: messages.filter(m => (own(m) ? m.sender_archived : m.recipient_archived) && !(own(m) ? m.sender_deleted : m.recipient_deleted)).length,
    trash: messages.filter(m => own(m) ? m.sender_deleted : m.recipient_deleted).length,
  };
}

function toast(message) {
  const n = document.createElement('div');
  n.className = 'wm-toast';
  n.textContent = message;
  document.body.appendChild(n);
  setTimeout(() => n.remove(), 1800);
}

function errorToast(error) {
  console.error('[WOLVEX MAIL]', error);
  toast(error?.message || 'MAIL ACTION FAILED');
}

function modalValues() {
  const modal = page?.querySelector('[data-compose-modal]');
  if (!modal) return null;
  return {
    to: modal.querySelector('[data-to]').value.trim(),
    subject: modal.querySelector('[data-subject]').value.trim(),
    body: modal.querySelector('[data-body]').value,
  };
}

async function saveDraft(values, id = null) {
  if (!values.to && !values.subject && !values.body.trim()) return null;
  const payload = {
    sender_id: user.id,
    recipient_id: null,
    sender_email: user.email || '',
    recipient_email: values.to || null,
    subject: values.subject,
    body: values.body,
    tag: 'DRAFT',
    sender_read: true,
    recipient_read: true,
    sender_starred: false,
    recipient_starred: false,
    sender_archived: false,
    recipient_archived: false,
    sender_deleted: false,
    recipient_deleted: false,
    sender_draft: true,
    recipient_draft: false,
  };
  let query = supabase.from('wolvex_mail_messages');
  const result = id
    ? await query.update(payload).eq('id', id).eq('sender_id', user.id).select('id').single()
    : await query.insert(payload).select('id').single();
  if (result.error) throw result.error;
  await loadMessages();
  return result.data?.id || id;
}

async function sendMessage(to, subject, body, threadId = null) {
  const { data, error } = await supabase.rpc('send_wolvex_mail', {
    p_recipient_email: to,
    p_subject: subject,
    p_body: body,
    p_thread_id: threadId,
  });
  if (error) throw error;
  await loadMessages();
  return data;
}

async function toggleStar(m) {
  const field = own(m) ? 'sender_starred' : 'recipient_starred';
  const owner = own(m) ? 'sender_id' : 'recipient_id';
  const { error } = await supabase.from('wolvex_mail_messages').update({ [field]: !Boolean(m[field]) }).eq('id', m.id).eq(owner, user.id);
  if (error) throw error;
}

async function move(m, action) {
  const mine = own(m);
  const owner = mine ? 'sender_id' : 'recipient_id';
  const values = action === 'archive'
    ? (mine ? { sender_archived: true, sender_deleted: false } : { recipient_archived: true, recipient_deleted: false })
    : (mine ? { sender_deleted: true, sender_archived: false } : { recipient_deleted: true, recipient_archived: false });
  const { error } = await supabase.from('wolvex_mail_messages').update(values).eq('id', m.id).eq(owner, user.id);
  if (error) throw error;
}

async function restore(m) {
  const mine = own(m);
  const owner = mine ? 'sender_id' : 'recipient_id';
  const field = activeFolder === 'trash' ? (mine ? 'sender_deleted' : 'recipient_deleted') : (mine ? 'sender_archived' : 'recipient_archived');
  const { error } = await supabase.from('wolvex_mail_messages').update({ [field]: false }).eq('id', m.id).eq(owner, user.id);
  if (error) throw error;
}

async function readMessage(m) {
  if (!m || own(m) || m.recipient_read || m.recipient_draft || !m.recipient_id) return;
  const { error } = await supabase.from('wolvex_mail_messages').update({ recipient_read: true }).eq('id', m.id).eq('recipient_id', user.id);
  if (error) throw error;
}

function openCompose(source = null, options = {}) {
  const modal = page.querySelector('[data-compose-modal]');
  if (!modal) return;
  draftId = options.draftId || null;
  modal.hidden = false;
  modal.querySelector('[data-to]').value = source?.recipient_email && source.recipient_id !== user.id ? source.recipient_email : (source?.recipient_email || '');
  modal.querySelector('[data-subject]').value = options.subject || source?.subject || '';
  modal.querySelector('[data-body]').value = options.body || source?.body || '';
  modal.querySelector('[data-to]').focus();
}

function closeCompose() {
  const modal = page?.querySelector('[data-compose-modal]');
  if (modal) modal.hidden = true;
  draftId = null;
}

async function closeComposeAndSave() {
  const values = modalValues();
  if (!values) return;
  if (!values.to && !values.subject && !values.body.trim()) { closeCompose(); return; }
  try {
    await saveDraft(values, draftId);
    closeCompose();
    activeFolder = 'drafts';
    selectedId = messages.find(m => m.sender_draft && m.sender_id === user.id)?.id || null;
    render();
    toast('DRAFT SAVED');
  } catch (error) { errorToast(error); }
}

async function discardDraft() {
  if (!draftId) { closeCompose(); return; }
  const { error } = await supabase.from('wolvex_mail_messages').delete().eq('id', draftId).eq('sender_id', user.id);
  if (error) throw error;
  closeCompose();
  await loadMessages();
  activeFolder = 'drafts';
  selectedId = visible()[0]?.id || null;
  render();
}

async function sendFromCompose() {
  const modal = page?.querySelector('[data-compose-modal]');
  if (!modal) return;
  const to = modal.querySelector('[data-to]').value.trim();
  const subject = modal.querySelector('[data-subject]').value.trim();
  const body = modal.querySelector('[data-body]').value.trim();
  const sendButton = modal.querySelector('[data-send]');
  if (!to || !body) { toast('RECIPIENT AND MESSAGE ARE REQUIRED'); return; }
  sendButton.disabled = true;
  sendButton.textContent = 'SENDING…';
  try {
    const source = draftId ? messages.find(m => m.id === draftId) : null;
    await sendMessage(to, subject, body, source?.thread_id || null);
    if (draftId) {
      const { error } = await supabase.from('wolvex_mail_messages').delete().eq('id', draftId).eq('sender_id', user.id);
      if (error) throw error;
    }
    closeCompose();
    activeFolder = 'sent';
    selectedId = visible()[0]?.id || null;
    render();
    toast('MESSAGE SENT');
  } catch (error) { errorToast(error); }
  finally { sendButton.disabled = false; sendButton.textContent = 'SEND'; }
}

async function performAction(action) {
  const m = selected();
  if (!m) return;
  try {
    if (action === 'star') await toggleStar(m);
    if (action === 'archive') await move(m, 'archive');
    if (action === 'delete') await move(m, 'delete');
    if (action === 'restore') await restore(m);
    await loadMessages();
    const list = visible();
    selectedId = list.some(x => x.id === m.id) ? m.id : (list[0]?.id || null);
    render();
    toast(action === 'star' ? (starred(messages.find(x => x.id === m.id)) ? 'STARRED' : 'UNSTARRED') : action === 'archive' ? 'MESSAGE ARCHIVED' : action === 'delete' ? 'MESSAGE MOVED TO TRASH' : 'MESSAGE RESTORED');
  } catch (error) { errorToast(error); }
}

function messageCard(m) {
  const unread = !own(m) && !m.recipient_read && !m.recipient_draft;
  return `<button class="wm-mail ${m.id === selectedId ? 'selected' : ''} ${unread ? 'unread' : ''}" data-message="${esc(m.id)}">
    <span class="wm-mail-avatar">${esc(initials(otherEmail(m)))}</span>
    <span class="wm-mail-main"><span class="wm-mail-row"><strong>${esc(otherEmail(m))}</strong><time>${esc(time(m.created_at))}</time></span><span class="wm-mail-subject">${esc(m.subject || '(NO SUBJECT)')}</span><span class="wm-mail-preview">${esc((m.body || '').slice(0, 130))}</span></span>
    <span class="wm-tag">${esc(m.tag || 'MAIL')}</span>
  </button>`;
}

function reader() {
  const m = selected();
  if (!m) return '<div class="wm-empty">SELECT A MESSAGE</div>';
  const kind = draft(m) ? 'DRAFT' : own(m) ? 'SENT' : 'INBOX';
  const canManage = !draft(m);
  return `<header class="wm-reader-head"><div><span class="wm-reader-meta">${esc(LABELS[activeFolder])} · ${kind}</span><h2>${esc(m.subject || '(NO SUBJECT)')}</h2></div><div class="wm-actions">${draft(m) ? '<button data-edit>EDIT</button>' : '<button data-reply>REPLY</button>'}<button data-star>${starred(m) ? 'UNSTAR' : 'STAR'}</button>${canManage && !['archive','trash'].includes(activeFolder) ? '<button data-archive>ARCHIVE</button>' : ''}${canManage && activeFolder !== 'trash' ? '<button data-delete>DELETE</button>' : ''}${['archive','trash'].includes(activeFolder) ? '<button data-restore>RESTORE</button>' : ''}</div></header>
    <div class="wm-sender"><span class="wm-large-avatar">${esc(initials(m.sender_email))}</span><div><strong>${esc(m.sender_email)}</strong><span>TO · ${esc(m.recipient_email || '(NOT SET)')}</span></div><time>${esc(time(m.created_at))}</time></div>
    <article class="wm-body">${esc(m.body || '').split('\n').map(line => line ? `<p>${line}</p>` : '<br>').join('')}</article>
    <div class="wm-secure-line"><span class="wm-dot"></span>WOLVEX PRIVATE CHANNEL <span>•</span> ACCOUNT VERIFIED</div>`;
}

function render() {
  if (!page) return;
  if (!user) return;
  const list = visible();
  if (selectedId && !list.some(m => m.id === selectedId)) selectedId = list[0]?.id || null;
  if (!selectedId) selectedId = list[0]?.id || null;
  const c = counts();
  page.innerHTML = `<div class="wm-shell"><span class="wm-orb gold" aria-hidden="true"></span><span class="wm-orb blue" aria-hidden="true"></span>
    <aside class="wm-sidebar"><div class="wm-brand"><span class="wm-mark">W</span><div><strong>WOLVEX<span>.VIP</span></strong><small>PRIVATE MAIL</small></div></div>
      <button class="wm-home" data-home><span>${icon('home')} BACK TO WOLVEX</span><small>HOME</small></button>
      <button class="wm-compose" data-compose><span>＋</span>COMPOSE</button>
      <nav class="wm-folders">${FOLDERS.map(id => `<button class="wm-folder ${id === activeFolder ? 'active' : ''}" data-folder="${id}">${icon(id === 'sent' ? 'sent' : id === 'drafts' ? 'draft' : id)}<span>${LABELS[id]}</span>${c[id] ? `<b>${c[id]}</b>` : ''}</button>`).join('')}</nav>
      <div class="wm-account"><span class="wm-avatar">${esc(initials(user.email))}</span><span class="wm-account-text"><strong>${esc(user.email || '')}</strong><small>ACCOUNT EMAIL</small></span><span class="wm-secure">SECURE</span></div>
    </aside>
    <section class="wm-list-pane"><header class="wm-topbar"><div><span class="wm-kicker">WOLVEX / COMMUNICATION</span><h1>MAIL</h1></div><label class="wm-search">${icon('search')}<input data-search value="${esc(searchText)}" placeholder="Search mail" /></label></header><div class="wm-list-head"><span>${LABELS[activeFolder]}</span><small>${list.length} MESSAGE${list.length === 1 ? '' : 'S'}</small></div><div class="wm-messages">${list.length ? list.map(messageCard).join('') : '<div class="wm-empty">NO MESSAGES IN THIS FOLDER</div>'}</div></section>
    <section class="wm-reader ${readerOpen ? 'is-open' : ''}">${reader()}</section>
    <div class="wm-modal" data-compose-modal hidden><div class="wm-card"><div class="wm-modal-head"><strong>${draftId ? 'EDIT DRAFT' : 'NEW MESSAGE'}</strong><button data-close aria-label="Close">×</button></div><label>TO<input data-to type="email" placeholder="recipient@wolvex.vip" /></label><label>SUBJECT<input data-subject placeholder="Subject" /></label><label>MESSAGE<textarea data-body rows="9" placeholder="Write your message..."></textarea></label><div class="wm-modal-actions"><button data-discard>DISCARD</button><button data-save>SAVE DRAFT</button><button class="primary" data-send>SEND</button></div></div></div>
  </div>`;
  bind();
}

function bind() {
  page.querySelector('[data-home]')?.addEventListener('click', () => { location.hash = '#/home'; });
  page.querySelector('[data-compose]')?.addEventListener('click', () => openCompose());
  page.querySelectorAll('[data-folder]').forEach(b => b.addEventListener('click', () => { activeFolder = b.dataset.folder; selectedId = null; readerOpen = false; render(); }));
  page.querySelectorAll('[data-message]').forEach(b => b.addEventListener('click', async () => { selectedId = b.dataset.message; readerOpen = true; const m = messages.find(x => x.id === selectedId); try { await readMessage(m); } catch (error) { console.error(error); } render(); }));
  page.querySelector('[data-search]')?.addEventListener('input', e => { searchText = e.target.value; const list = page.querySelectorAll('[data-message]'); const q = searchText.toLowerCase().trim(); list.forEach(b => { b.hidden = !!q && !b.textContent.toLowerCase().includes(q); }); });
  page.querySelector('[data-star]')?.addEventListener('click', () => performAction('star'));
  page.querySelector('[data-archive]')?.addEventListener('click', () => performAction('archive'));
  page.querySelector('[data-delete]')?.addEventListener('click', () => performAction('delete'));
  page.querySelector('[data-restore]')?.addEventListener('click', () => performAction('restore'));
  page.querySelector('[data-edit]')?.addEventListener('click', () => { const m = selected(); openCompose(m, { draftId: m?.id }); });
  page.querySelector('[data-reply]')?.addEventListener('click', () => { const m = selected(); if (!m) return; openCompose(m, { subject: (m.subject || '').startsWith('Re:') ? m.subject : `Re: ${m.subject || ''}`, body: '' }); });
  page.querySelector('[data-close]')?.addEventListener('click', () => closeCompose());
  page.querySelector('[data-save]')?.addEventListener('click', closeComposeAndSave);
  page.querySelector('[data-discard]')?.addEventListener('click', async () => { try { await discardDraft(); } catch (error) { errorToast(error); } });
  page.querySelector('[data-send]')?.addEventListener('click', sendFromCompose);
}

async function mount() {
  if (!active()) {
    if (page) { page.remove(); page = null; }
    hideRoot(false);
    observer?.disconnect(); observer = null;
    return;
  }
  hideRoot(true);
  if (!user) {
    try { user = await sessionUser(); } catch (error) { console.error(error); }
  }
  if (!user) { location.hash = '#/home'; return; }
  if (!page) { page = document.createElement('main'); page.id = 'wolvex-mail-page'; document.body.appendChild(page); }
  try { await loadMessages(); render(); } catch (error) {
    page.innerHTML = `<div class="wm-empty wm-error">UNABLE TO LOAD WOLVEX MAIL<br><small>${esc(error?.message || 'Please refresh and try again.')}</small></div>`;
  }
  if (!observer) {
    observer = new MutationObserver(() => { if (active() && page && !page.isConnected) document.body.appendChild(page); });
    observer.observe(document.body, { childList: true });
  }
}

window.addEventListener('hashchange', () => { void mount(); });
document.addEventListener('DOMContentLoaded', () => { void mount(); }, { once: true });
void mount();
