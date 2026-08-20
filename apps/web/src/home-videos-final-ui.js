const FILTER_STORAGE_KEY='wolvex:home-active-filter';
const VALID_FILTERS=new Set(['all','images','videos','phrases','saved']);

let soundEnabled=false;
let boundHome=null;
let boundVideos=[];
let soundToast=null;
let currentFilter='all';
let recovering=false;
let videoObserver=null;

function isHome(page){return page?.querySelector('.dashboard-kicker')?.textContent?.trim()==='HOME / PERSONAL FEED'}
function videosIn(page){return [...(page?.querySelectorAll('.feed-list video.post-media')||[])];}

function readStoredFilter(){
  try{const stored=window.localStorage.getItem(FILTER_STORAGE_KEY);return VALID_FILTERS.has(stored)?stored:'all'}catch{return 'all'}
}
function detectCurrentFilter(page){const pageFilter=page?.dataset?.homeFilter;return VALID_FILTERS.has(pageFilter)?pageFilter:readStoredFilter()}

function syncSoundButton(video,enabled){
  const button=video?.closest('article.post-card')?.querySelector('[data-home-sound]');
  if(!button)return;
  button.textContent=enabled?'🔊':'🔇';
  button.setAttribute('aria-label',enabled?'Mute all videos':'Enable sound for all videos');
  button.setAttribute('aria-pressed',String(enabled));
}
function showSoundHint(){
  if(soundToast)soundToast.remove();
  soundToast=document.createElement('div');
  soundToast.className='home-sound-hint';
  soundToast.textContent='Sound enabled for all videos';
  document.body.appendChild(soundToast);
  requestAnimationFrame(()=>soundToast?.classList.add('is-visible'));
  setTimeout(()=>{soundToast?.classList.remove('is-visible');setTimeout(()=>soundToast?.remove(),220)},1100);
}
function current(){
  const feed=boundHome?.querySelector('.feed-list');if(!feed)return null;
  const fr=feed.getBoundingClientRect(),cy=fr.top+fr.height/2;let best=null,d=Infinity;
  boundVideos.forEach(v=>{const c=v.closest('article.post-card');if(!c)return;const r=c.getBoundingClientRect();if(r.bottom<=fr.top||r.top>=fr.bottom)return;const dd=Math.abs((r.top+r.height/2)-cy);if(dd<d){d=dd;best=v}});
  return best;
}
function applySound(video){
  video.muted=!soundEnabled;video.defaultMuted=!soundEnabled;
  if(soundEnabled)video.removeAttribute('muted');else video.setAttribute('muted','');
  syncSoundButton(video,soundEnabled);
}
function pauseOthers(active){boundVideos.forEach(v=>{if(v!==active){try{v.pause()}catch{}}})}
function playOne(video){
  if(!video)return false;
  applySound(video);video.playsInline=true;video.autoplay=true;video.loop=true;
  if(!video.paused&&!video.ended)return true;
  try{const p=video.play();if(p?.catch)p.catch(()=>{});return true}catch{return false}
}
function activate(v){
  if(!v)return;
  pauseOthers(v);
  boundVideos.forEach(x=>x.closest('article.post-card')?.toggleAttribute('data-home-active',x===v));
  playOne(v);
}
function setSound(enabled,sourceVideo=null){
  soundEnabled=enabled;
  boundVideos.forEach(v=>applySound(v));
  const active=sourceVideo||current()||boundVideos[0];
  if(active){
    if(enabled){activate(active);showSoundHint()}else{try{active.pause()}catch{};applySound(active)}
  }
}
function startVideo(video){if(video)activate(video)}
function ensureSoundButton(card,video){
  if(card.querySelector('[data-home-sound]'))return;
  const row=card.querySelector('.explore-interaction-row');if(!row)return;
  const button=document.createElement('button');
  button.type='button';button.className='explore-interaction-button home-video-sound-button';button.dataset.homeSound='true';
  button.setAttribute('aria-pressed',String(soundEnabled));button.setAttribute('aria-label',soundEnabled?'Mute all videos':'Enable sound for all videos');button.textContent=soundEnabled?'🔊':'🔇';
  button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();setSound(!soundEnabled,video)});
  row.prepend(button);
}

function observeVideos(page){
  if(videoObserver){try{videoObserver.disconnect()}catch{};videoObserver=null}
  if(!page)return;
  const feed=page.querySelector('.feed-list');if(!feed)return;
  videoObserver=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      const video=entry.target;
      if(!entry.isIntersecting||entry.intersectionRatio<0.65)return;
      if(currentFilter==='videos')activate(video);
    });
  },{root:feed,threshold:[0.35,0.65,0.9]});
  boundVideos.forEach(v=>videoObserver.observe(v));
}

function mount(page){
  if(!page||!isHome(page)||currentFilter!=='videos')return;
  boundHome=page;boundVideos=videosIn(page);if(!boundVideos.length)return;
  boundVideos.forEach(v=>{
    v.playsInline=true;v.autoplay=true;v.loop=true;v.preload='auto';
    v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');v.setAttribute('autoplay','');v.setAttribute('preload','auto');v.controls=true;
    applySound(v);
    const card=v.closest('article.post-card');if(card)ensureSoundButton(card,v);
    if(v.dataset.homeUiBound)return;
    v.dataset.homeUiBound='true';
    v.addEventListener('click',()=>{if(v.paused)startVideo(v)});
  });
  const feed=page.querySelector('.feed-list');
  if(feed&&!feed.dataset.homeFinalScroll){feed.dataset.homeFinalScroll='true';feed.addEventListener('scroll',()=>requestAnimationFrame(()=>activate(current())),{passive:true})}
  observeVideos(page);
  const active=current()||boundVideos[0];requestAnimationFrame(()=>activate(active));
}

function recoverVideos(page){
  if(recovering||!page||!isHome(page))return;
  recovering=true;
  const run=()=>{
    const livePage=[...document.querySelectorAll('.dashboard-center')].find(isHome)||page;
    if(!livePage||!isHome(livePage)){recovering=false;return}
    currentFilter=detectCurrentFilter(livePage);
    if(currentFilter!=='videos'){recovering=false;return}
    mount(livePage);
    boundVideos.forEach(v=>{v.controls=true;v.autoplay=true;v.loop=true;v.playsInline=true;v.muted=!soundEnabled;v.defaultMuted=!soundEnabled;syncSoundButton(v,soundEnabled)});
    const active=current()||boundVideos[0];
    if(active)requestAnimationFrame(()=>activate(active));
    recovering=false;
  };
  requestAnimationFrame(run);[100,300,700,1200].forEach(delay=>setTimeout(run,delay));
}

window.addEventListener('wolvex:home-filter',e=>{
  const page=e.detail?.page;if(!page||!isHome(page))return;
  currentFilter=VALID_FILTERS.has(e.detail?.filter)?e.detail.filter:'all';
  try{window.localStorage.setItem(FILTER_STORAGE_KEY,currentFilter)}catch{}
  if(currentFilter==='videos')setTimeout(()=>mount(page),0);
  else{if(videoObserver){try{videoObserver.disconnect()}catch{};videoObserver=null}boundVideos.forEach(v=>{try{v.pause()}catch{}});boundVideos=[];boundHome=null}
});
window.addEventListener('pageshow',()=>{const page=[...document.querySelectorAll('.dashboard-center')].find(isHome);if(page&&detectCurrentFilter(page)==='videos')recoverVideos(page)});
window.addEventListener('focus',()=>{const page=[...document.querySelectorAll('.dashboard-center')].find(isHome);if(page&&detectCurrentFilter(page)==='videos')recoverVideos(page)});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;const page=[...document.querySelectorAll('.dashboard-center')].find(isHome);if(page&&detectCurrentFilter(page)==='videos')recoverVideos(page)});
document.addEventListener('DOMContentLoaded',()=>{const find=()=>{const page=[...document.querySelectorAll('.dashboard-center')].find(isHome);if(!page)return;currentFilter=detectCurrentFilter(page);if(currentFilter==='videos')mount(page)};[0,100,300,800,1500].forEach(delay=>setTimeout(find,delay))});