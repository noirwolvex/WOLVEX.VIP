import './noir-email-route.css';
import './noir-email-viewport-fix.css';
import { supabase } from './lib/supabase';

const ROUTE = '#/email';
let mounted = null;
let isolationObserver = null;
let user = null;
let mails = [];
let activeFolder = 'inbox';
let selectedId = null;

const FOLDER_LABELS = { inbox:'INBOX', sent:'SENT', drafts:'DRAFTS', archive:'ARCHIVE', trash:'TRASH', starred:'STARRED' };
function isActiveRoute(){ return location.hash===ROUTE || location.hash.startsWith(`${ROUTE}/`); }
function esc(value=''){ return String(value).replace(/[&<>\"']/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c])); }
function initials(email=''){ const p=email.split('@')[0].split(/[._-]+/).filter(Boolean); return p.slice(0,2).map(x=>x[0]?.toUpperCase()||'').join('')||'WV'; }
function formatTime(value){ const d=new Date(value); return Number.isNaN(d.getTime())?'':d.toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}); }
function icon(name){ const m={
 inbox:'<path d="M4 5.5h16v13H4z"/><path d="M4 13h4l1.5 3h5L16 13h4"/>',
 star:'<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.9-5.4 2.9 1-6-4.4-4.3 6.1-.9L12 3Z"/>',
 send:'<path d="M21 3 3 10.5l7 3 3 7L21 3Z"/><path d="m10 13 11-10"/>',
 drafts:'<path d="M4 5h16v14H4z"/><path d="m7 9 5 3 5-3"/>',
 archive:'<path d="M4 6h16v3H4z"/><path d="M5.5 9h13v9h-13z"/><path d="M9 13h6"/>',
 trash:'<path d="M5 7h14"/><path d="M9 7V4h6v3"/><path d="m7 7 1 13h8l1-13"/>',
 search:'<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2.1-1.2L14 3h-4l-.5 2.7a7 7 0 0 0-2.1 1.2l-2.3-1-2 3.4 2 1.5 2.3-1a7 7 0 0 0 2.1 1.2L10 21h4l.5-2.7a7 7 0 0 0 2.1-1.2l2.3 1 2.3-3.4-2-1.5A7 7 0 0 0 19 12Z"/>'
 }; return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${m[name]||''}</svg>`; }
function isMine(mail){ return mail?.sender_id===user?.id; }
function isStarred(mail){ return mail ? (isMine(mail)?mail.sender_starred:mail.recipient_starred) : false; }
function folderFor(mail){
 const mine=isMine(mail);
 if(mine?mail.sender_deleted:mail.recipient_deleted) return 'trash';
 if(mine?mail.sender_archived:mail.recipient_archived) return 'archive';
 if(mine?mail.sender_draft:mail.recipient_draft) return 'drafts';
 return mine?'sent':'inbox';
}
function visibleMails(){ return mails.filter(mail=>{ const mine=isMine(mail); if(activeFolder==='starred') return mine?mail.sender_starred:mail.recipient_starred; if(activeFolder==='drafts') return mine?mail.sender_draft:mail.recipient_draft; return folderFor(mail)===activeFolder; }); }
function selectedMail(){ return mails.find(m=>m.id===selectedId)||visibleMails()[0]||null; }
function setIsolation(enabled){
 const root=document.getElementById('root');
 if(enabled){ if(root)root.style.setProperty('display','none','important'); document.documentElement.style.overflow=''; document.documentElement.style.overflow='hidden'; if(!isolationObserver){ isolationObserver=new MutationObserver(()=>{ if(!isActiveRoute())return; const r=document.getElementById('root'); if(r)r.style.setProperty('display','none','important'); }); isolationObserver.observe(document.body,{childList:true,subtree:true}); } }
 else { isolationObserver?.disconnect(); isolationObserver=null; if(root)root.style.removeProperty('display'); document.documentElement.style.overflow=''; }
}
async function getSessionUser(){ const {data,error}=await supabase.auth.getSession(); if(error)throw error; return data.session?.user||null; }
async function loadMails(){ const {data,error}=await supabase.from('wolvex_mail_messages').select('id,thread_id,sender_id,recipient_id,sender_email,recipient_email,subject,body,tag,sender_read,recipient_read,sender_deleted,recipient_deleted,sender_archived,recipient_archived,sender_starred,recipient_starred,sender_draft,recipient_draft,created_at').order('created_at',{ascending:false}); if(error)throw error; mails=data||[]; }
async function markRead(mail){ if(!mail||mail.recipient_id!==user?.id||mail.recipient_read)return; const {error}=await supabase.from('wolvex_mail_messages').update({recipient_read:true}).eq('id',mail.id).eq('recipient_id',user.id); if(error)throw error; mail.recipient_read=true; }
async function sendMail(to,subject,body){ const {error}=await supabase.rpc('send_wolvex_mail',{p_recipient_email:to.trim(),p_subject:subject.trim(),p_body:body.trim()}); if(error)throw error; await loadMails(); activeFolder='sent'; selectedId=visibleMails()[0]?.id||null; }
async function saveDraft(to,subject,body,id=null){ if(!user||(!to.trim()&&!subject.trim()&&!body.trim()))return; const values={sender_id:user.id,recipient_id:user.id,sender_email:user.email||'',recipient_email:to.trim()||user.email||'',subject:subject.trim(),body,tag:'DRAFT',sender_read:true,recipient_read:true,sender_deleted:false,recipient_deleted:false,sender_archived:false,recipient_archived:false,sender_starred:false,recipient_starred:false,sender_draft:true,recipient_draft:false}; const q=id?supabase.from('wolvex_mail_messages').update(values).eq('id',id).eq('sender_id',user.id):supabase.from('wolvex_mail_messages').insert(values); const {error}=await q; if(error)throw error; await loadMails(); }
async function toggleStar(mail){ if(!mail)return; const mine=isMine(mail),key=mine?'sender_starred':'recipient_starred'; const {error}=await supabase.from('wolvex_mail_messages').update({[key]:!mail[key]}).eq('id',mail.id).eq(mine?'sender_id':'recipient_id',user.id); if(error)throw error; await loadMails(); }
async function moveCurrent(action){ const mail=selectedMail(); if(!mail)return; const mine=isMine(mail),owner=mine?'sender_id':'recipient_id'; const values=action==='archive'?(mine?{sender_archived:true,sender_deleted:false}:{recipient_archived:true,recipient_deleted:false}):(mine?{sender_deleted:true,sender_archived:false}:{recipient_deleted:true,recipient_archived:false}); const {error}=await supabase.from('wolvex_mail_messages').update(values).eq('id',mail.id).eq(owner,user.id); if(error)throw error; await loadMails(); selectedId=visibleMails()[0]?.id||null; }
async function restoreCurrent(){ const mail=selectedMail(); if(!mail)return; const mine=isMine(mail),owner=mine?'sender_id':'recipient_id'; const values=activeFolder==='trash'?(mine?{sender_deleted:false}:{recipient_deleted:false}):activeFolder==='archive'?(mine?{sender_archived:false}:{recipient_archived:false}):{}; if(!Object.keys(values).length)return; const {error}=await supabase.from('wolvex_mail_messages').update(values).eq('id',mail.id).eq(owner,user.id); if(error)throw error; await loadMails(); }
function toast(message){ const n=document.createElement('div'); n.className='wem-toast'; n.textContent=message; document.body.appendChild(n); setTimeout(()=>n.remove(),1800); }
function showError(error){ if(mounted)mounted.innerHTML=`<div class="wem-empty">UNABLE TO LOAD WOLVEX MAIL<br><small>${esc(error?.message||'Please refresh and try again.')}</small></div>`; }
function renderShell(){
 if(!mounted||!user)return;
 const current=selectedMail(),list=visibleMails(), counts={
  inbox:mails.filter(m=>m.recipient_id===user.id&&!m.recipient_read&&!m.recipient_deleted&&!m.recipient_archived&&!m.recipient_draft).length,
  sent:mails.filter(m=>m.sender_id===user.id&&!m.sender_deleted&&!m.sender_archived&&!m.sender_draft).length,
  drafts:mails.filter(m=>m.sender_id===user.id&&m.sender_draft&&!m.sender_deleted).length,
  archive:mails.filter(m=>{const mine=isMine(m);return (mine?m.sender_archived:m.recipient_archived)&&!(mine?m.sender_deleted:m.recipient_deleted);}).length,
  trash:mails.filter(m=>isMine(m)?m.sender_deleted:m.recipient_deleted).length,
  starred:mails.filter(m=>isStarred(m)).length
 };
 const other=mail=>isMine(mail)?mail.recipient_email:mail.sender_email;
 mounted.innerHTML=`<div class="wem-shell">
  <aside class="wem-sidebar"><div class="wem-brand"><span class="wem-mark">W</span><div><strong>WOLVEX<span>.VIP</span></strong><small>PRIVATE MAIL</small></div></div><button class="wem-compose" data-compose><span>＋</span> COMPOSE</button><nav class="wem-folders">${[['inbox','INBOX','inbox'],['starred','STARRED','star'],['sent','SENT','send'],['drafts','DRAFTS','drafts'],['archive','ARCHIVE','archive'],['trash','TRASH','trash']].map(([id,label,ico])=>`<button class="wem-folder ${id===activeFolder?'active':''}" data-folder="${id}">${icon(ico)}<span>${label}</span>${counts[id]?`<b>${counts[id]}</b>`:''}</button>`).join('')}</nav><div class="wem-sidebar-foot"><button class="wem-mini"><span class="wem-avatar">${esc(initials(user.email))}</span><span><strong>${esc(user.email)}</strong><small>ACCOUNT EMAIL</small></span></button><button class="wem-icon-btn" title="Settings">${icon('settings')}</button></div></aside>
  <section class="wem-list-pane"><header class="wem-topbar"><div><span class="wem-kicker">WOLVEX / COMMUNICATION</span><h1>MAIL</h1></div><div class="wem-top-actions"><label class="wem-search">${icon('search')}<input data-search placeholder="Search mail" /></label><button class="wem-icon-btn" title="Settings">${icon('settings')}</button></div></header><div class="wem-list-head"><span>${FOLDER_LABELS[activeFolder]}</span><small>${list.length} MESSAGE${list.length===1?'':'S'}</small></div><div class="wem-messages">${list.length?list.map(mail=>{const unread=mail.recipient_id===user.id&&!mail.recipient_read&&!mail.recipient_draft;return `<button class="wem-mail ${mail.id===current?.id?'selected':''} ${unread?'unread':''}" data-mail-id="${esc(mail.id)}"><span class="wem-mail-avatar">${esc(initials(other(mail)))}</span><span class="wem-mail-main"><span class="wem-mail-row"><strong>${esc(other(mail))}</strong><time>${esc(formatTime(mail.created_at))}</time></span><span class="wem-mail-subject">${esc(mail.subject||'(NO SUBJECT)')}</span><span class="wem-mail-preview">${esc((mail.body||'').slice(0,120))}</span></span><span class="wem-tag">${esc(mail.tag||'MAIL')}</span></button>`;}).join(''):'<div class="wem-empty">NO MESSAGES IN THIS FOLDER</div>'}</div></section>
  <section class="wem-reader">${current?`<header class="wem-reader-head"><div><span>${esc(FOLDER_LABELS[activeFolder]||'MAIL')} · ${esc(isMine(current)?'SENT':'INBOX')}</span><h2>${esc(current.subject||'(NO SUBJECT)')}</h2></div><div class="wem-reader-actions"><button data-reply>REPLY</button><button data-star>${isStarred(current)?'UNSTAR':'STAR'}</button>${activeFolder!=='archive'&&activeFolder!=='trash'&&activeFolder!=='drafts'?'<button data-archive>ARCHIVE</button>':''}${activeFolder!=='trash'&&activeFolder!=='drafts'?'<button data-delete>DELETE</button>':''}${activeFolder==='trash'||activeFolder==='archive'?'<button data-restore>RESTORE</button>':''}</div></header><div class="wem-sender"><span class="wem-large-avatar">${esc(initials(current.sender_email))}</span><div><strong>${esc(current.sender_email)}</strong><span>TO · ${esc(current.recipient_email)}</span></div><time>${esc(formatTime(current.created_at))}</time></div><article class="wem-body">${esc(current.body||'').split('\n').map(line=>line?`<p>${line}</p>`:'<br>').join('')}</article><div class="wem-secure"><span class="wem-secure-dot"></span> WOLVEX PRIVATE CHANNEL <span>•</span> ACCOUNT VERIFIED</div>`:'<div class="wem-empty">SELECT A MESSAGE</div>'}</section>
 </div><div class="wem-compose-modal" data-modal hidden><div class="wem-modal-card"><div class="wem-modal-head"><strong>NEW MESSAGE</strong><button data-close>×</button></div><label>TO<input data-to type="email" placeholder="recipient@wolvex.vip"></label><label>SUBJECT<input data-subject placeholder="Subject"></label><label>MESSAGE<textarea data-body rows="8" placeholder="Write your message..."></textarea></label><div class="wem-modal-actions"><button data-discard>DISCARD</button><button class="primary" data-send>SEND</button></div></div></div>`;
 mounted.querySelector('[data-search]')?.addEventListener('input',e=>{const q=e.target.value.toLowerCase().trim();mounted.querySelectorAll('[data-mail-id]').forEach(b=>{b.hidden=Boolean(q)&&!b.textContent.toLowerCase().includes(q);});});
 mounted.querySelectorAll('[data-folder]').forEach(b=>b.addEventListener('click',()=>{activeFolder=b.dataset.folder;selectedId=visibleMails()[0]?.id||null;renderShell();}));
 mounted.querySelectorAll('[data-mail-id]').forEach(b=>b.addEventListener('click',async()=>{selectedId=b.dataset.mailId;try{await markRead(selectedMail());}catch(error){console.error(error);}renderShell();}));
 mounted.querySelector('[data-compose]')?.addEventListener('click',()=>{const modal=mounted.querySelector('[data-modal]');modal.hidden=false;modal.querySelector('[data-to]').value='';modal.querySelector('[data-subject]').value='';modal.querySelector('[data-body]').value='';modal.querySelector('[data-to]').focus();});
 mounted.querySelector('[data-discard]')?.addEventListener('click',()=>{mounted.querySelector('[data-modal]').hidden=true;});
 mounted.querySelector('[data-send]')?.addEventListener('click',async()=>{const modal=mounted.querySelector('[data-modal]'),to=modal.querySelector('[data-to]').value.trim(),subject=modal.querySelector('[data-subject]').value.trim(),body=modal.querySelector('[data-body]').value.trim(),button=modal.querySelector('[data-send]');if(!to||!body)return;button.disabled=true;button.textContent='SENDING…';try{await sendMail(to,subject,body);modal.hidden=true;renderShell();toast('MESSAGE SENT');}catch(error){toast(error?.message||'MESSAGE FAILED');}finally{button.disabled=false;button.textContent='SEND';}});
 mounted.querySelector('[data-reply]')?.addEventListener('click',()=>{const mail=selectedMail(),modal=mounted.querySelector('[data-modal]');if(!mail)return;modal.hidden=false;modal.querySelector('[data-to]').value=isMine(mail)?mail.recipient_email:mail.sender_email;modal.querySelector('[data-subject]').value=(mail.subject||'').startsWith('Re:')?mail.subject:`Re: ${mail.subject||''}`;modal.querySelector('[data-body]').value='';modal.querySelector('[data-body]').focus();});
 mounted.querySelector('[data-star]')?.addEventListener('click',async()=>{try{await toggleStar(selectedMail());renderShell();toast(isStarred(selectedMail())?'STARRED':'UNSTARRED');}catch(error){toast(error?.message||'STAR FAILED');}});
 mounted.querySelector('[data-archive]')?.addEventListener('click',async()=>{try{await moveCurrent('archive');renderShell();toast('MESSAGE ARCHIVED');}catch(error){toast(error?.message||'ARCHIVE FAILED');}});
 mounted.querySelector('[data-delete]')?.addEventListener('click',async()=>{try{await moveCurrent('delete');renderShell();toast('MESSAGE MOVED TO TRASH');}catch(error){toast(error?.message||'DELETE FAILED');}});
 mounted.querySelector('[data-restore]')?.addEventListener('click',async()=>{try{await restoreCurrent();renderShell();toast('MESSAGE RESTORED');}catch(error){toast(error?.message||'RESTORE FAILED');}});
}
async function render(){ if(!isActiveRoute()){mounted?.remove();mounted=null;setIsolation(false);return;} setIsolation(true); try{user=await getSessionUser();if(!user){location.hash='#/home';return;}await loadMails();mounted?.remove();mounted=document.createElement('main');mounted.id='wolvex-email-page';document.body.appendChild(mounted);selectedId=selectedId||visibleMails()[0]?.id||null;renderShell();}catch(error){console.error('[WOLVEX MAIL]',error);mounted?.remove();mounted=document.createElement('main');mounted.id='wolvex-email-page';document.body.appendChild(mounted);showError(error);}}
window.addEventListener('hashchange',()=>void render());
document.addEventListener('DOMContentLoaded',()=>void render(),{once:true});
void render();