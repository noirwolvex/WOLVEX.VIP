import { supabase } from './lib/supabase';

const PROFILE_ROUTE='#/profile';
let page=null,style=null,currentUserId=null;

function esc(v=''){return String(v).replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]));}
function loadCss(){if(style)return;style=document.createElement('link');style.rel='stylesheet';style.href='/src/profile-page.css';document.head.appendChild(style)}
function isProfile(){return location.hash.startsWith(PROFILE_ROUTE)}
async function getProfileData(){
  const {data:{session},error:sessionError}=await supabase.auth.getSession();
  if(sessionError)throw sessionError;
  if(!session?.user)return null;
  const id=session.user.id;
  const [{data:profile,error:profileError},{data:posts,error:postsError}]=await Promise.all([
    supabase.from('profiles').select('id,username,display_name,avatar_url,bio').eq('id',id).maybeSingle(),
    supabase.from('posts').select('id,content,media_url,media_type,created_at').eq('author_id',id).order('created_at',{ascending:false}).limit(30)
  ]);
  if(profileError)throw profileError;
  if(postsError)throw postsError;
  const [{count:followers},{count:following}]=await Promise.all([
    supabase.from('follows').select('id',{count:'exact',head:true}).eq('following_id',id),
    supabase.from('follows').select('id',{count:'exact',head:true}).eq('follower_id',id)
  ]);
  return {session,profile:profile||{id,username:session.user.user_metadata?.user_name||'user',display_name:session.user.user_metadata?.name||'WOLVEX',avatar_url:session.user.user_metadata?.avatar_url||'',bio:''},posts:posts||[],followers:followers||0,following:following||0};
}
function card(post,index){
  const media=post.media_url?`<${post.media_type==='video'?'video':'img'} ${post.media_type==='video'?'src':'src'}="${esc(post.media_url)}" ${post.media_type==='video'?'muted loop playsinline':''} alt="">`:'';
  const background=`radial-gradient(circle at ${25+((index*17)%55)}% ${24+((index*13)%50)}%,rgba(159,223,255,.18),transparent 22%),linear-gradient(145deg,#101721,#07090d)`;
  return `<article class="wxp-post">${media||`<div style="width:100%;height:100%;background:${background}"></div>`}<div class="wxp-post-meta"><strong>${esc((post.media_type||'POST').toUpperCase())} / ${String(index+1).padStart(2,'0')}</strong><span>${esc(post.content?.slice(0,24)||'WOLVEX')}</span></div></article>`;
}
async function render(){
  if(!isProfile()){page?.remove();page=null;currentUserId=null;document.documentElement.style.overflow='';return;}
  loadCss();
  try{
    const data=await getProfileData();
    if(!data){location.hash='#/home';return;}
    if(page&&currentUserId===data.session.user.id)return;
    page?.remove();
    currentUserId=data.session.user.id;
    document.documentElement.style.overflow='hidden';
    const p=data.profile;
    const posts=data.posts;
    const avatar=p.avatar_url?`<img src="${esc(p.avatar_url)}" alt="">`:esc((p.display_name||p.username||'W').slice(0,1).toUpperCase());
    page=document.createElement('main');
    page.id='wolvex-profile-page';
    page.innerHTML=`<div class="wxp-shell"><div class="wxp-top"><div class="wxp-brand">WOLVEX / PROFILE</div><button class="wxp-back" type="button">← BACK</button></div><section class="wxp-hero"><div class="wxp-cover"></div><div class="wxp-profile-row"><div class="wxp-avatar">${avatar}</div><div class="wxp-identity"><div class="wxp-name">${esc(p.display_name||p.username||'WOLVEX')}</div><div class="wxp-handle">@${esc(p.username||'member')}</div><div class="wxp-bio">${esc(p.bio||'Building creative worlds through code, design, motion and ideas.')}</div></div><div class="wxp-actions"><button class="wxp-action primary" type="button">EDIT PROFILE</button><button class="wxp-action" type="button">SHARE</button></div></div><div class="wxp-stats"><div class="wxp-stat"><strong>${posts.length}</strong><span>POSTS</span></div><div class="wxp-stat"><strong>${data.followers}</strong><span>FOLLOWERS</span></div><div class="wxp-stat"><strong>${data.following}</strong><span>FOLLOWING</span></div></div></section><nav class="wxp-tabs" aria-label="Profile content"><button class="wxp-tab active">POSTS</button><button class="wxp-tab">IMAGES</button><button class="wxp-tab">VIDEOS</button><button class="wxp-tab">SAVED</button></nav><section class="wxp-grid">${posts.length?posts.map(card).join(''):`<div class="wxp-empty">No posts yet.</div>`}</section></div>`;
    document.body.appendChild(page);
    page.querySelector('.wxp-back').onclick=()=>location.hash='#/home';
  }catch(error){
    page?.remove();
    page=document.createElement('main');
    page.id='wolvex-profile-page';
    page.innerHTML=`<div class="wxp-shell"><div class="wxp-top"><div class="wxp-brand">WOLVEX / PROFILE</div><button class="wxp-back" type="button">← BACK</button></div><section class="wxp-hero"><div class="wxp-profile-row"><div class="wxp-identity"><div class="wxp-name">Unable to load profile</div><div class="wxp-bio">${esc(error?.message||'Please refresh and try again.')}</div></div></div></section></div>`;
    document.body.appendChild(page);page.querySelector('.wxp-back').onclick=()=>location.hash='#/home';
  }
}
window.addEventListener('hashchange',render);
window.addEventListener('pageshow',render);
window.addEventListener('DOMContentLoaded',render,{once:true});
render();
