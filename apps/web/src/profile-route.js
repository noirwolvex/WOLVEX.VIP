import { supabase } from './lib/supabase';

const PROFILE_ROUTE = '#/profile';
let page = null, style = null, currentUserId = null;
function esc(v = '') { return String(v).replace(/[&<>\"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '\"':'&quot;', "'":'&#39;' }[c])); }
function loadCss() { if (style) return; style = document.createElement('link'); style.rel = 'stylesheet'; style.href = '/src/profile-page.css'; document.head.appendChild(style); }
function isProfile() { return location.hash === PROFILE_ROUTE || location.hash.startsWith(PROFILE_ROUTE + '/'); }
function getRouteUser(){ const raw = location.hash.slice(PROFILE_ROUTE.length).replace(/^\//,''); return raw ? decodeURIComponent(raw).replace(/^@/,'').trim() : null; }

async function getProfileData(target = null) {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!session?.user) return null;

  const targetValue = target ? target.replace(/^@/, '').trim() : null;
  let profile = null;

  if (targetValue) {
    const byUsername = await supabase.from('profiles').select('id,username,display_name,avatar_url,bio').ilike('username', targetValue).limit(1);
    if (byUsername.error) throw byUsername.error;
    profile = byUsername.data?.[0] || null;

    if (!profile && /^[0-9a-f-]{36}$/i.test(targetValue)) {
      const byId = await supabase.from('profiles').select('id,username,display_name,avatar_url,bio').eq('id', targetValue).limit(1);
      if (byId.error) throw byId.error;
      profile = byId.data?.[0] || null;
    }
  } else {
    const own = await supabase.from('profiles').select('id,username,display_name,avatar_url,bio').eq('id', session.user.id).limit(1);
    if (own.error) throw own.error;
    profile = own.data?.[0] || null;
  }

  const id = profile?.id || (!targetValue ? session.user.id : null);
  if (!id) return null;

  const postsResult = await supabase.from('posts').select('id,content,media_url,media_type,created_at').eq('author_id', id).order('created_at', { ascending:false }).limit(50);
  if (postsResult.error) throw postsResult.error;

  let followers = 0;
  let following = 0;
  try {
    const [followersResult, followingResult] = await Promise.all([
      supabase.from('follows').select('id', { count:'exact', head:true }).eq('following_id', id),
      supabase.from('follows').select('id', { count:'exact', head:true }).eq('follower_id', id)
    ]);
    followers = followersResult.count || 0;
    following = followingResult.count || 0;
  } catch {}

  const safeProfile = profile || {
    id,
    username: session.user.user_metadata?.user_name || session.user.email?.split('@')[0] || 'user',
    display_name: session.user.user_metadata?.name || session.user.user_metadata?.full_name || 'WOLVEX',
    avatar_url: session.user.user_metadata?.avatar_url || '',
    bio: ''
  };

  return { session, isOwner:id===session.user.id, profile:safeProfile, posts:postsResult.data || [], followers, following };
}

function card(post,index){
  if(post.media_url&&post.media_type==='video')return `<article class="wxp-post wxp-post-video"><video src="${esc(post.media_url)}" muted loop playsinline preload="metadata"></video><div class="wxp-post-meta"><strong>MOTION / ${String(index+1).padStart(2,'0')}</strong><span>${esc(post.content?.slice(0,24)||'WOLVEX')}</span></div></article>`;
  if(post.media_url)return `<article class="wxp-post wxp-post-image"><img src="${esc(post.media_url)}" alt="" loading="lazy"><div class="wxp-post-meta"><strong>VISUAL / ${String(index+1).padStart(2,'0')}</strong><span>${esc(post.content?.slice(0,24)||'WOLVEX')}</span></div></article>`;
  const text=String(post.content||'').trim();
  const background=`radial-gradient(circle at ${25+((index*17)%55)}% ${24+((index*13)%50)}%,rgba(159,223,255,.22),transparent 25%),radial-gradient(circle at ${72-((index*11)%35)}% ${70-((index*7)%28)}%,rgba(217,184,108,.16),transparent 30%),linear-gradient(145deg,#111821,#05070b)`;
  return `<article class="wxp-post wxp-post-text"><div class="wxp-post-text-bg" style="background:${background}"></div><div class="wxp-post-quote"><span class="wxp-post-quote-mark">“</span><p>${esc(text||'WOLVEX')}</p><span class="wxp-post-quote-mark wxp-post-quote-mark-end">”</span></div><div class="wxp-post-meta"><strong>POST / ${String(index+1).padStart(2,'0')}</strong><span>TEXT / PHRASE</span></div></article>`;
}

function renderEditor(data){
  const p=data.profile;
  const avatar=p.avatar_url?`<img src="${esc(p.avatar_url)}" alt="">`:esc((p.display_name||p.username||'W').slice(0,1).toUpperCase());
  const editor=document.createElement('div'); editor.className='wxp-editor-backdrop';
  editor.innerHTML=`<section class="wxp-editor" role="dialog" aria-modal="true" aria-label="Edit profile"><button class="wxp-editor-close" type="button" aria-label="Close">×</button><div class="wxp-editor-kicker">WOLVEX / IDENTITY</div><h2>Edit profile</h2><div class="wxp-editor-avatar">${avatar}</div><form class="wxp-editor-form"><label><span>Display name</span><input name="display_name" value="${esc(p.display_name||'')}" maxlength="80" required></label><label><span>Username</span><input name="username" value="${esc(p.username||'')}" maxlength="40" required></label><label><span>Bio</span><textarea name="bio" maxlength="280" rows="4">${esc(p.bio||'')}</textarea></label><label><span>Avatar URL</span><input name="avatar_url" value="${esc(p.avatar_url||'')}" placeholder="https://..."></label><p class="wxp-editor-error" role="alert"></p><button class="wxp-editor-save" type="submit">SAVE CHANGES <span>↗</span></button></form></section>`;
  document.body.appendChild(editor);
  const close=()=>editor.remove(); editor.querySelector('.wxp-editor-close').onclick=close; editor.addEventListener('click',e=>{if(e.target===editor)close();});
  editor.querySelector('form').addEventListener('submit',async e=>{e.preventDefault();const form=new FormData(e.currentTarget);const payload={display_name:String(form.get('display_name')||'').trim(),username:String(form.get('username')||'').trim().replace(/^@/,''),bio:String(form.get('bio')||'').trim(),avatar_url:String(form.get('avatar_url')||'').trim()};const errorBox=editor.querySelector('.wxp-editor-error');if(!payload.display_name||!payload.username){errorBox.textContent='Display name and username are required.';return;}const save=editor.querySelector('.wxp-editor-save');save.disabled=true;save.textContent='SAVING…';errorBox.textContent='';try{const {error}=await supabase.from('profiles').update(payload).eq('id',currentUserId);if(error)throw error;close();await render(true);}catch(error){errorBox.textContent=error?.message||'Unable to save profile.';save.disabled=false;save.innerHTML='SAVE CHANGES <span>↗</span>';}});
}

function bindTabs(data){const tabs=[...page.querySelectorAll('.wxp-tab')],grid=page.querySelector('.wxp-grid');const apply=filter=>{tabs.forEach(t=>t.classList.toggle('active',t.dataset.filter===filter));let filtered=data.posts;if(filter==='visuals')filtered=data.posts.filter(p=>p.media_url&&p.media_type!=='video');else if(filter==='motion')filtered=data.posts.filter(p=>p.media_url&&p.media_type==='video');else if(filter==='post')filtered=data.posts.filter(p=>!p.media_url);grid.innerHTML=filtered.length?filtered.map(card).join(''):`<div class="wxp-empty">No ${filter==='all'?'content':filter} yet.</div>`;};tabs.forEach(tab=>{tab.onclick=()=>apply(tab.dataset.filter);});apply('all');}

async function render(force=false){
  if(!isProfile()){page?.remove();page=null;currentUserId=null;document.documentElement.style.overflow='';return;}
  loadCss();
  try{
    const target=getRouteUser();
    const data=await getProfileData(target);
    if(!data){
      if(target){
        page?.remove();page=document.createElement('main');page.id='wolvex-profile-page';
        page.innerHTML=`<div class="wxp-shell"><div class="wxp-top"><div class="wxp-brand">WOLVEX / PROFILE</div><button class="wxp-back" type="button">← BACK</button></div><section class="wxp-hero"><div class="wxp-profile-row"><div class="wxp-identity"><div class="wxp-name">USER NOT FOUND</div><div class="wxp-bio">This profile does not exist or is unavailable.</div></div></div></section></div>`;
        document.body.appendChild(page); page.querySelector('.wxp-back').onclick=()=>{page?.remove();page=null;document.documentElement.style.overflow='';location.hash='#/home';}; return;
      }
      location.hash='#/home'; return;
    }
    if(page&&currentUserId===data.profile?.id&&!force)return;
    page?.remove(); currentUserId=data.profile.id; document.documentElement.style.overflow='hidden';
    const p=data.profile; const avatar=p.avatar_url?`<img src="${esc(p.avatar_url)}" alt="">`:esc((p.display_name||p.username||'W').slice(0,1).toUpperCase());
    page=document.createElement('main'); page.id='wolvex-profile-page';
    page.innerHTML=`<div class="wxp-shell"><div class="wxp-top"><div class="wxp-brand">WOLVEX / PROFILE</div><button class="wxp-back" type="button">← BACK</button></div><section class="wxp-hero"><div class="wxp-cover"></div><div class="wxp-profile-row"><div class="wxp-avatar">${avatar}</div><div class="wxp-identity"><div class="wxp-name">${esc(p.display_name||p.username||'WOLVEX')}</div><div class="wxp-handle">@${esc(p.username||'member')}</div><div class="wxp-bio">${esc(p.bio||'Building creative worlds through code, design, motion and ideas.')}</div></div><div class="wxp-actions">${data.isOwner?`<button class="wxp-action primary" id="wxp-edit" type="button">EDIT PROFILE</button>`:''}<button class="wxp-action" id="wxp-share" type="button">SHARE</button></div></div><div class="wxp-stats"><div class="wxp-stat"><strong>${data.posts.length}</strong><span>POSTS</span></div><div class="wxp-stat"><strong>${data.followers}</strong><span>FOLLOWERS</span></div><div class="wxp-stat"><strong>${data.following}</strong><span>FOLLOWING</span></div></div></section><nav class="wxp-tabs" aria-label="Profile content"><button class="wxp-tab active" data-filter="all">ALL</button><button class="wxp-tab" data-filter="visuals">VISUALS</button><button class="wxp-tab" data-filter="motion">MOTION</button><button class="wxp-tab" data-filter="post">POST</button></nav><section class="wxp-grid"></section></div>`;
    document.body.appendChild(page);
    page.querySelector('.wxp-back').onclick=()=>{page?.remove();page=null;document.documentElement.style.overflow='';location.hash='#/home';};
    if(data.isOwner)page.querySelector('#wxp-edit').onclick=()=>renderEditor(data);
    page.querySelector('#wxp-share').onclick=async()=>{const url=location.href;try{await navigator.clipboard?.writeText(url);page.querySelector('#wxp-share').textContent='COPIED';setTimeout(()=>{if(page?.querySelector('#wxp-share'))page.querySelector('#wxp-share').textContent='SHARE';},1200)}catch{}};
    bindTabs(data);
  }catch(error){
    page?.remove();page=document.createElement('main');page.id='wolvex-profile-page';page.innerHTML=`<div class="wxp-shell"><div class="wxp-top"><div class="wxp-brand">WOLVEX / PROFILE</div><button class="wxp-back" type="button">← BACK</button></div><section class="wxp-hero"><div class="wxp-profile-row"><div class="wxp-identity"><div class="wxp-name">Unable to load profile</div><div class="wxp-bio">${esc(error?.message||'Please refresh and try again.')}</div></div></div></section></div>`;document.body.appendChild(page);page.querySelector('.wxp-back').onclick=()=>{page?.remove();page=null;document.documentElement.style.overflow='';location.hash='#/home';};
  }
}
window.addEventListener('hashchange',()=>render());window.addEventListener('pageshow',()=>render());document.addEventListener('DOMContentLoaded',()=>render(),{once:true});render();