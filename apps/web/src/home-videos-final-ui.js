const FILTER_STORAGE_KEY='wolvex:home-active-filter';
const VALID_FILTERS=new Set(['all','images','videos','phrases','saved']);

let currentFilter='all';
let page=null;
let videos=[];
let active=null;
let observer=null;
let soundEnabled=false;
let internalPause=false;
let scrollFrame=0;
let wasPlayingBeforeHide=null;
let isHidden=false;

const isHome=p=>p?.querySelector('.dashboard-kicker')?.textContent?.trim()==='HOME / PERSONAL FEED';
const getPage=()=>[...document.querySelectorAll('.dashboard-center')].find(isHome)||null;
const getVideos=p=>[...(p?.querySelectorAll('.feed-list video.post-media')||[])];
const readFilter=p=>{const v=p?.dataset?.homeFilter;if(VALID_FILTERS.has(v))return v;try{const s=localStorage.getItem(FILTER_STORAGE_KEY);return VALID_FILTERS.has(s)?s:'all'}catch{return'all'}};

function syncSoundButton(video){
  const button=video?.closest('article.post-card')?.querySelector('[data-home-sound]');
  if(!button)return;
  const on=soundEnabled&&video===active;
  button.textContent=on?'🔊':'🔇';
  button.setAttribute('aria-label',on?'Mute active video':'Enable sound');
  button.setAttribute('aria-pressed',String(on));
}
function syncSound(){videos.forEach(syncSoundButton)}
function pause(video){if(!video)return;try{video.pause()}catch{}}
function pauseOthers(except=null){internalPause=true;videos.forEach(v=>{if(v!==except)pause(v)});internalPause=false}
function applyState(muteAll=false){
  videos.forEach(v=>{
    const isActive=v===active;
    v.controls=true;
    v.playsInline=true;
    v.loop=true;
    v.autoplay=false;
    v.removeAttribute('autoplay');
    const muted=muteAll||!(soundEnabled&&isActive);
    v.muted=muted;
    v.defaultMuted=muted;
    if(muted)v.setAttribute('muted','');else v.removeAttribute('muted');
  });
  if(active&&!muteAll){
    active.autoplay=true;
    active.setAttribute('autoplay','');
  }
  syncSound();
}
function playActiveMuted(force=true){
  if(!active)return Promise.resolve(false);
  applyState(true);
  if(!force&&active.dataset.homeUserPaused)return Promise.resolve(false);
  try{
    const result=active.play();
    if(result?.then)return result.then(()=>true).catch(()=>false);
    return Promise.resolve(true);
  }catch{return Promise.resolve(false)}
}
function restoreSoundAfterAutoplay(){
  if(!active)return;
  if(soundEnabled){
    active.muted=false;
    active.defaultMuted=false;
    active.removeAttribute('muted');
  }
  applyState(false);
}
function resumeAfterReturn(){
  const p=getPage();
  if(!p||readFilter(p)!=='videos')return;
  currentFilter='videos';
  page=p;
  videos=getVideos(page);
  videos.forEach(v=>{
    v.controls=true;
    v.playsInline=true;
    v.loop=true;
    v.preload='auto';
    v.autoplay=false;
    v.removeAttribute('autoplay');
    v.muted=true;
    v.defaultMuted=true;
    v.setAttribute('muted','');
    v.setAttribute('playsinline','');
    v.setAttribute('webkit-playsinline','');
    const card=v.closest('article.post-card');
    if(card)ensureSoundButton(card,v);
    bindVideo(v);
  });
  const next=active&&videos.includes(active)?active:(centeredVideo()||videos[0]);
  pauseOthers(next);
  active=next||null;
  if(!active)return;
  videos.forEach(v=>v.closest('article.post-card')?.toggleAttribute('data-home-active',v===active));
  const shouldResume=wasPlayingBeforeHide===active||wasPlayingBeforeHide===true;
  if(shouldResume){
    const attempt=()=>{
      if(document.visibilityState!=='visible'||!active)return;
      playActiveMuted(true).then(ok=>{
        if(ok){
          restoreSoundAfterAutoplay();
          wasPlayingBeforeHide=null;
        }
      });
    };
    requestAnimationFrame(attempt);
    [100,250,500,900].forEach(delay=>setTimeout(attempt,delay));
  }else{
    applyState(false);
  }
}
function setActive(video,play=true,force=false){
  if(!video||!videos.includes(video))return;
  if(active===video&&!force){applyState();if(play)playActiveMuted(false);return}
  pauseOthers(video);
  active=video;
  delete active.dataset.homeUserPaused;
  videos.forEach(v=>v.closest('article.post-card')?.toggleAttribute('data-home-active',v===active));
  applyState();
  if(play)requestAnimationFrame(()=>playActiveMuted(true));
}
function centeredVideo(){const feed=page?.querySelector('.feed-list');if(!feed)return null;const fr=feed.getBoundingClientRect(),cy=fr.top+fr.height/2;let best=null,d=Infinity;videos.forEach(v=>{const card=v.closest('article.post-card');if(!card)return;const r=card.getBoundingClientRect();if(r.bottom<=fr.top||r.top>=fr.bottom)return;const dd=Math.abs(r.top+r.height/2-cy);if(dd<d){d=dd;best=v}});return best}
function ensureSoundButton(card,video){if(!card||card.querySelector('[data-home-sound]'))return;const row=card.querySelector('.explore-interaction-row');if(!row)return;const button=document.createElement('button');button.type='button';button.className='explore-interaction-button home-video-sound-button';button.dataset.homeSound='true';button.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();soundEnabled=!soundEnabled;applyState();if(soundEnabled&&active)playActiveMuted(false).then(()=>restoreSoundAfterAutoplay())});row.prepend(button);syncSoundButton(video)}
function bindVideo(video){if(video.dataset.homePlaybackBound)return;video.dataset.homePlaybackBound='true';video.addEventListener('pause',()=>{if(!internalPause&&video===active&&!isHidden)video.dataset.homeUserPaused='true'});video.addEventListener('play',()=>{if(video===active)delete video.dataset.homeUserPaused;else setActive(video,false,true)})}
function setupObserver(){if(observer){try{observer.disconnect()}catch{};observer=null}const feed=page?.querySelector('.feed-list');if(!feed)return;observer=new IntersectionObserver(()=>{if(currentFilter!=='videos'||document.visibilityState!=='visible')return;const next=centeredVideo();if(next&&next!==active)setActive(next,true,false)},{root:feed,threshold:[0.65,0.9]});videos.forEach(v=>observer.observe(v))}
function scheduleScroll(){if(scrollFrame)return;scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;if(currentFilter!=='videos'||document.visibilityState!=='visible')return;const next=centeredVideo();if(next&&next!==active)setActive(next,true,false)})}
function mount(p,resume=true){if(!p||!isHome(p)||currentFilter!=='videos')return;page=p;videos=getVideos(page);videos.forEach(v=>{v.controls=true;v.playsInline=true;v.loop=true;v.preload='auto';v.autoplay=false;v.removeAttribute('autoplay');v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');const card=v.closest('article.post-card');if(card)ensureSoundButton(card,v);bindVideo(v)});const feed=page.querySelector('.feed-list');if(feed&&!feed.dataset.homeVideoPlaybackBound){feed.dataset.homeVideoPlaybackBound='true';feed.addEventListener('scroll',scheduleScroll,{passive:true})}setupObserver();const next=centeredVideo()||videos[0];if(resume)setActive(next,true,true);else{pauseOthers();active=null;applyState(true)}}
function cleanup(){if(observer){try{observer.disconnect()}catch{};observer=null}if(scrollFrame){cancelAnimationFrame(scrollFrame);scrollFrame=0}pauseOthers();videos.forEach(v=>{v.autoplay=false;v.removeAttribute('autoplay');delete v.dataset.homeUserPaused;v.muted=true;v.defaultMuted=true});active=null;videos=[];page=null}
function handleFilter(e){const p=e.detail?.page;if(!p||!isHome(p))return;currentFilter=VALID_FILTERS.has(e.detail?.filter)?e.detail.filter:'all';try{localStorage.setItem(FILTER_STORAGE_KEY,currentFilter)}catch{}if(currentFilter==='videos')mount(p,true);else cleanup()}
function recover(){resumeAfterReturn()}
window.addEventListener('wolvex:home-filter',handleFilter);
window.addEventListener('pageshow',e=>{if(e.persisted)recover()});
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden'){
    isHidden=true;
    if(currentFilter==='videos'){
      wasPlayingBeforeHide=!!active&&!active.paused;
      pauseOthers();
      videos.forEach(v=>{v.muted=true;v.defaultMuted=true;v.autoplay=false;v.removeAttribute('autoplay')});
    }
  }else{
    isHidden=false;
    if(currentFilter==='videos')recover();
  }
});
window.addEventListener('focus',()=>{if(currentFilter==='videos'&&document.visibilityState==='visible')recover()});
document.addEventListener('DOMContentLoaded',()=>{const p=getPage();if(p){currentFilter=readFilter(p);if(currentFilter==='videos')mount(p,true)}});
