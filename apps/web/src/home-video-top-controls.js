let activePage=null;
let activeVideos=[];
let currentFilter='all';

function isHome(page){return page?.querySelector('.dashboard-kicker')?.textContent?.trim()==='HOME / PERSONAL FEED'}
function getVideos(page){return [...(page?.querySelectorAll('.feed-list article.post-card[data-home-reel="true"] video.post-media')||[])];}
function formatTime(seconds){if(!Number.isFinite(seconds)||seconds<0)return '0:00';const s=Math.floor(seconds);const m=Math.floor(s/60);const r=s%60;return `${m}:${String(r).padStart(2,'0')}`}
function syncTime(video){const el=video.closest('article.post-card')?.querySelector('[data-home-video-time]');if(el)el.textContent=`${formatTime(video.currentTime)} / ${formatTime(video.duration)}`}
function setAllSound(enabled,source=null){activeVideos.forEach(v=>{v.muted=!enabled;v.defaultMuted=!enabled;if(enabled)v.removeAttribute('muted');else v.setAttribute('muted','');syncTime(v)});if(enabled&&source){try{const p=source.play();if(p?.catch)p.catch(()=>{})}catch{}}}
function buildControls(card,video){if(card.querySelector('[data-home-top-controls]'))return;video.controls=true;const wrap=document.createElement('div');wrap.className='home-video-top-controls';wrap.dataset.homeTopControls='true';const time=document.createElement('div');time.className='home-video-time';time.dataset.homeVideoTime='true';time.textContent=`${formatTime(video.currentTime)} / ${formatTime(video.duration)}`;wrap.append(time);card.prepend(wrap);video.addEventListener('timeupdate',()=>syncTime(video));video.addEventListener('loadedmetadata',()=>syncTime(video));video.addEventListener('durationchange',()=>syncTime(video));}
function mount(page){if(!page||!isHome(page)||currentFilter!=='videos')return;activePage=page;activeVideos=getVideos(page);activeVideos.forEach(v=>{const card=v.closest('article.post-card');if(card)buildControls(card,v);});}
window.addEventListener('wolvex:home-filter',e=>{currentFilter=e.detail?.filter||'all';if(currentFilter==='videos')setTimeout(()=>mount(e.detail?.page),0);else{activePage=null;activeVideos=[]}});
window.addEventListener('pageshow',()=>{const page=[...document.querySelectorAll('.dashboard-center')].find(isHome);if(page&&currentFilter==='videos')setTimeout(()=>mount(page),0)});
window.addEventListener('focus',()=>{const page=[...document.querySelectorAll('.dashboard-center')].find(isHome);if(page&&currentFilter==='videos')setTimeout(()=>mount(page),0)});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;const page=[...document.querySelectorAll('.dashboard-center')].find(isHome);if(page&&currentFilter==='videos')setTimeout(()=>mount(page),0)});
document.addEventListener('DOMContentLoaded',()=>[0,100,300,800,1500].forEach(delay=>setTimeout(()=>{if(currentFilter==='videos'&&activePage)mount(activePage)},delay)));