const ROUTE_RE = /^#\/community\/([^/?#]+)$/;
let routeRoot = null;
let styleLink = null;
let luxuryStyleLink = null;
let iconStyleLink = null;
let creativityModulePromise = null;

const ICONS = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5 7.5 12l7 7"/><path d="M8 12h9"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="5.8"/><path d="m15.2 15.2 4.2 4.2"/></svg>',
  more: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6.5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="17.5" cy="12" r="1.2" fill="currentColor" stroke="none"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4.5 5 15 7-15 7 3-7z"/><path d="M7.5 12h12"/></svg>',
  hash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 4-2 16M17 4l-2 16M4 9h16M3 15h16"/></svg>',
};

function esc(value = '') { return String(value).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function getCommunity(id) {
  try {
    const mem = window.__WOLVEX_ACTIVE_COMMUNITY__;
    if (mem && String(mem.id) === id) return mem;
    const raw = sessionStorage.getItem('wolvex:active-community');
    const stored = raw ? JSON.parse(raw) : null;
    if (stored && String(stored.id) === id) return stored;
  } catch {}
  return {id,name:id.replace(/[-_]+/g,' '),description:'A new community inside WOLVEX.',image:'',members:1};
}
function ensureStyle(){
  if (!styleLink) { styleLink=document.createElement('link'); styleLink.rel='stylesheet'; styleLink.href='/src/pages/community-chat-page.css'; document.head.appendChild(styleLink); }
  if (!luxuryStyleLink) { luxuryStyleLink=document.createElement('link'); luxuryStyleLink.rel='stylesheet'; luxuryStyleLink.href='/src/pages/community-chat-luxury.css'; document.head.appendChild(luxuryStyleLink); }
  if (!iconStyleLink) { iconStyleLink=document.createElement('link'); iconStyleLink.rel='stylesheet'; iconStyleLink.href='/src/pages/community-chat-icons.css'; document.head.appendChild(iconStyleLink); }
}
function close(){ routeRoot?.remove(); routeRoot=null; document.documentElement.classList.remove('wolvex-chat-route-active'); document.body.classList.remove('wolvex-chat-route-active'); document.body.style.overflow=''; }
function open(c){
  close(); ensureStyle();
  routeRoot=document.createElement('div'); routeRoot.id='wolvex-community-chat-route'; routeRoot.style.position='fixed'; routeRoot.style.inset='0'; routeRoot.style.zIndex='2147483647'; routeRoot.style.width='100vw'; routeRoot.style.height='100vh'; routeRoot.style.background='#090705';
  routeRoot.innerHTML=`<main class="ccp-page"><div class="ccp-topbar"><button class="ccp-back" type="button"><span class="ccp-icon">${ICONS.back}</span><span>Communities</span></button><div class="ccp-community-title">${avatar(c)}<div><strong>${esc(c.name)}</strong><span>${Number(c.members)||1} member${Number(c.members)===1?'':'s'}</span></div></div><div class="ccp-top-actions"><button type="button" aria-label="Search"><span class="ccp-icon">${ICONS.search}</span></button><button type="button" aria-label="More options"><span class="ccp-icon">${ICONS.more}</span></button></div></div><div class="ccp-layout"><aside class="ccp-channels"><div class="ccp-rail-logo">W</div><div class="ccp-section-head"><span>CHANNELS</span><button type="button" aria-label="Add channel"><span class="ccp-icon">${ICONS.plus}</span></button></div><button class="ccp-channel active" type="button"><span class="ccp-channel-icon">${ICONS.hash}</span><span>general</span></button><button class="ccp-channel muted" type="button"><span class="ccp-channel-icon">${ICONS.plus}</span><span>Add channel</span></button><div class="ccp-channel-bottom"><span>${Number(c.members)||1} MEMBER${Number(c.members)===1?'':'S'}</span><span class="ccp-online"><i></i> ONLINE</span></div></aside><section class="ccp-chat"><div class="ccp-chat-head"><span class="ccp-hash">${ICONS.hash}</span><strong>general</strong><span class="ccp-topic">Community conversation</span></div><div class="ccp-messages"><div class="ccp-welcome">${avatar(c,true)}<div><div class="ccp-kicker">WELCOME TO</div><h1>${esc(c.name)}</h1><p>${esc(c.description)}</p></div></div><article class="ccp-message system"><div class="ccp-message-avatar">W</div><div class="ccp-message-body"><div class="ccp-message-meta"><strong>WOLVEX</strong><time>now</time></div><p>Welcome to ${esc(c.name)}.</p></div></article></div><form class="ccp-composer"><button type="button" aria-label="Add attachment"><span class="ccp-icon">${ICONS.plus}</span></button><input placeholder="Message #general" maxlength="2000"><button type="submit" aria-label="Send message"><span class="ccp-icon">${ICONS.send}</span></button></form></section><aside class="ccp-members"><div class="ccp-members-head"><span>MEMBERS</span><strong>${Number(c.members)||1}</strong></div><div class="ccp-member-group"><div class="ccp-member-group-title">ONLINE — 1</div><div class="ccp-member"><span class="ccp-status"></span><div><strong>You</strong><small>@creator</small></div></div></div></aside></div></main>`;
  document.body.appendChild(routeRoot); document.documentElement.classList.add('wolvex-chat-route-active'); document.body.classList.add('wolvex-chat-route-active'); document.body.style.overflow='hidden';
  routeRoot.querySelector('.ccp-back')?.addEventListener('click',()=>{ close(); window.location.hash='#/home'; setTimeout(()=>document.dispatchEvent(new CustomEvent('noir:community',{detail:{action:'create'}})),0); });
  const form=routeRoot.querySelector('.ccp-composer'), input=routeRoot.querySelector('.ccp-composer input'), messages=routeRoot.querySelector('.ccp-messages');
  form?.addEventListener('submit',(e)=>{e.preventDefault(); const v=input.value.trim(); if(!v)return; const article=document.createElement('article'); article.className='ccp-message'; article.innerHTML=`<div class="ccp-message-avatar">Y</div><div class="ccp-message-body"><div class="ccp-message-meta"><strong>You</strong><time>now</time></div><p>${esc(v)}</p></div>`; messages.appendChild(article); input.value=''; messages.scrollTop=messages.scrollHeight;});
}
function avatar(c, large=false){ const cls=large?'ccp-avatar ccp-avatar-large':'ccp-avatar'; return c.image?`<div class="${cls}"><img src="${esc(c.image)}" alt=""></div>`:`<div class="${cls}"><span>${esc((c.name||'C')[0].toUpperCase())}</span></div>`; }
async function loadCreativity(){ if(!creativityModulePromise) creativityModulePromise=import('./creativity-route.js'); return creativityModulePromise; }
function sync(){ const hash=location.hash; if(/^#\/creativity(?:\/)?$/.test(hash)){ close(); void loadCreativity(); return; } const m=hash.match(ROUTE_RE); if(!m){close();return;} open(getCommunity(decodeURIComponent(m[1]))); }
window.addEventListener('hashchange',sync); window.addEventListener('DOMContentLoaded',sync); sync();
