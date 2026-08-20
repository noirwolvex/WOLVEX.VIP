const FILTER_STORAGE_KEY='wolvex:home-active-filter';
const VALID_FILTERS=new Set(['all','images','videos','phrases','saved']);

let soundEnabled=false;
let boundHome=null;
let boundVideos=[];
let soundToast=null;
let syncingSound=false;
let currentFilter='all';
let recovering=false;

function isHome(page){return page?.querySelector('.dashboard-kicker')?.textContent?.trim()==='HOME / PERSONAL FEED'}
function videosIn(page){return [...(page?.querySelectorAll('.feed-list video.post-media')||[])];}

function readStoredFilter(){
  try{
    const stored=window.localStorage.getItem(FILTER_STORAGE_KEY);
    return VALID_FILTERS.has(stored)?stored:'all';
  }catch{
    return 'all';
  }
}

function detectCurrentFilter(page){
  const pageFilter=page?.dataset?.homeFilter;
  return VALID_FILTERS.has(pageFilter)?pageFilter:readStoredFilter();
}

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
  const feed=boundHome?.querySelector('.feed-list');
  if(!feed)return null;
  const fr=feed.getBoundingClientRect();
  const cy=fr.top+fr.height/2;
  let best=null,d=Infinity;
  boundVideos.forEach(v=>{
    const c=v.closest('article.post-card');
    if(!c)return;
    const r=c.getBoundingClientRect();
    if(r.bottom<=fr.top||r.top>=fr.bottom)return;
    const dd=Math.abs((r.top+r.height/2)-cy);
    if(dd<d){d=dd;best=v}
  });
  return best;
}

function applySound(video){
  video.muted=!soundEnabled;
  video.defaultMuted=!soundEnabled;
  if(soundEnabled)video.removeAttribute('muted');else video.setAttribute('muted','');
  syncSoundButton(video,soundEnabled);
}

function pauseOthers(active){
  boundVideos.forEach(v=>{if(v!==active){try{v.pause()}catch{}}})
}

function playOne(video){
  if(!video)return;
  applySound(video);
  video.playsInline=true;
  video.autoplay=true;
  video.loop=true;
  if(!video.paused&&!video.ended)return;
  try{const p=video.play();if(p?.catch)p.catch(()=>{})}catch{}
}

function activate(v){
  if(!v)return;
  pauseOthers(v);
  boundVideos.forEach(x=>x.closest('article.post-card')?.toggleAttribute('data-home-active',x===v));
  playOne(v);
}

function setSound(enabled,sourceVideo=null){
  soundEnabled=enabled;
  syncingSound=true;
  boundVideos.forEach(v=>applySound(v));
  syncingSound=false;

  const active=sourceVideo||current()||boundVideos[0];
  if(active){
    if(enabled){
      activate(active);
      showSoundHint();
    }else{
      try{active.pause()}catch{}
      applySound(active);
    }
  }
}

function startVideo(video){
  if(!video)return;
  activate(video);
}

function ensureSoundButton(card,video){
  if(card.querySelector('[data-home-sound]'))return;
  const row=card.querySelector('.explore-interaction-row');
  if(!row)return;
  const button=document.createElement('button');
  button.type='button';
  button.className='explore-interaction-button home-video-sound-button';
  button.dataset.homeSound='true';
  button.setAttribute('aria-pressed',String(soundEnabled));
  button.setAttribute('aria-label',soundEnabled?'Mute all videos':'Enable sound for all videos');
  button.textContent=soundEnabled?'🔊':'🔇';
  button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();setSound(!soundEnabled,video)});
  row.prepend(button);
}

function mount(page){
  if(!page||!isHome(page)||currentFilter!=='videos')return;
  boundHome=page;
  boundVideos=videosIn(page);
  if(!boundVideos.length)return;

  boundVideos.forEach(v=>{
    v.playsInline=true;v.autoplay=true;v.loop=true;v.preload='auto';
    v.setAttribute('playsinline','');
    v.setAttribute('webkit-playsinline','');
    v.setAttribute('autoplay','');
    v.setAttribute('preload','auto');
    v.controls=true;
    applySound(v);

    const card=v.closest('article.post-card');
    if(card)ensureSoundButton(card,v);
    if(v.dataset.homeUiBound)return;
    v.dataset.homeUiBound='true';

    v.addEventListener('click',()=>{if(v.paused)startVideo(v)});
    v.addEventListener('canplay',()=>{if(v===current())activate(v)},{once:true});
  });

  const feed=page.querySelector('.feed-list');
  if(feed&&!feed.dataset.homeFinalScroll){
    feed.dataset.homeFinalScroll='true';
    feed.addEventListener('scroll',()=>{requestAnimationFrame(()=>activate(current()))},{passive:true});
  }

  const active=current()||boundVideos[0];
  requestAnimationFrame(()=>activate(active));
}

function recoverVideos(page){
  if(recovering)return;
  if(!page||!isHome(page)||currentFilter!=='videos')return;
  recovering=true;

  const run=()=>{
    const livePage=[...document.querySelectorAll('.dashboard-center')].find(isHome)||page;
    if(!livePage||!isHome(livePage)){
      recovering=false;
      return;
    }

    currentFilter=detectCurrentFilter(livePage);
    if(currentFilter!=='videos'){
      recovering=false;
      return;
    }

    mount(livePage);
    const active=current()||boundVideos[0];
    if(active){
      active.controls=true;
      active.autoplay=true;
      active.loop=true;
      active.muted=!soundEnabled;
      active.defaultMuted=!soundEnabled;
      try{active.load()}catch{}
      requestAnimationFrame(()=>activate(active));
    }
    recovering=false;
  };

  requestAnimationFrame(run);
  [80,250,600,1200].forEach(delay=>setTimeout(run,delay));
}

window.addEventListener('wolvex:home-filter',e=>{
  const page=e.detail?.page;
  if(!page||!isHome(page))return;
  currentFilter=VALID_FILTERS.has(e.detail?.filter)?e.detail.filter:'all';
  try{window.localStorage.setItem(FILTER_STORAGE_KEY,currentFilter)}catch{}

  if(currentFilter==='videos'){
    setTimeout(()=>mount(page),0);
  }else{
    boundVideos.forEach(v=>{try{v.pause()}catch{}});
    boundVideos=[];
    boundHome=null;
  }
});

window.addEventListener('pageshow',()=>{
  const page=[...document.querySelectorAll('.dashboard-center')].find(isHome);
  if(!page)return;
  currentFilter=detectCurrentFilter(page);
  if(currentFilter==='videos')recoverVideos(page);
});

window.addEventListener('focus',()=>{
  const page=[...document.querySelectorAll('.dashboard-center')].find(isHome);
  if(page&&detectCurrentFilter(page)==='videos')recoverVideos(page);
});

document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState!=='visible')return;
  const page=[...document.querySelectorAll('.dashboard-center')].find(isHome);
  if(page&&detectCurrentFilter(page)==='videos')recoverVideos(page);
});

document.addEventListener('DOMContentLoaded',()=>{
  const find=()=>{
    const page=[...document.querySelectorAll('.dashboard-center')].find(isHome);
    if(!page)return;
    currentFilter=detectCurrentFilter(page);
    if(currentFilter==='videos')mount(page);
  };
  [0,100,300,800,1500].forEach(delay=>setTimeout(find,delay));
});
