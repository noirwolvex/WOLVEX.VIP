let activePage=null;
let activeVideos=[];
let currentFilter='all';

function isHome(page){return page?.querySelector('.dashboard-kicker')?.textContent?.trim()==='HOME / PERSONAL FEED'}
function getVideos(page){return [...(page?.querySelectorAll('.feed-list article.post-card[data-home-reel="true"] video.post-media')||[])];}
function formatTime(seconds){if(!Number.isFinite(seconds)||seconds<0)return '0:00';const s=Math.floor(seconds);const m=Math.floor(s/60);const r=s%60;return `${m}:${String(r).padStart(2,'0')}`}
function syncTime(video){const el=video.closest('article.post-card')?.querySelector('[data-home-video-time]');if(!el)return;el.textContent=`${formatTime(video.currentTime)} / ${formatTime(video.duration)}`}
function syncSound(){activeVideos.forEach(v=>{const btn=v.closest('article.post-card')?.querySelector('[data-home-top-sound]');if(!btn)return;const on=!v.muted;btn.textContent=on?'🔊':'🔇';btn.setAttribute('aria-label',on?'Mute all videos':'Enable sound for all videos');btn.setAttribute('aria-pressed',String(on))})}
function setAllSound(enabled,source=null){activeVideos.forEach(v=>{v.muted=!enabled;v.defaultMuted=!enabled;if(enabled)v.removeAttribute('muted');else v.setAttribute('muted','');syncTime(v)});syncSound();if(enabled&&source){const p=source.play();if(p?.catch)p.catch(()=>{})}}
function buildControls(card,video){if(card.querySelector('[data-home-top-controls]'))return;video.controls=false;const wrap=document.createElement('div');wrap.className='home-video-top-controls';wrap.dataset.homeTopControls='true';const time=document.createElement('div');time.className='home-video-time';time.dataset.homeVideoTime='true';time.textContent=`${formatTime(video.currentTime)} / ${formatTime(video.duration)}`;const sound=document.createElement('button');sound.type='button';sound.className='home-video-top-sound';sound.dataset.homeTopSound='true';sound.textContent=video.muted?'🔇':'🔊';sound.setAttribute('aria-label',video.muted?'Enable sound for all videos':'Mute all videos');sound.setAttribute('aria-pressed',String(!video.muted));sound.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();setAllSound(video.muted,video)});wrap.append(time,sound);card.prepend(wrap);video.addEventListener('timeupdate',()=>syncTime(video));video.addEventListener('loadedmetadata',()=>syncTime(video));video.addEventListener('durationchange',()=>syncTime(video));}
function mount(page){if(!page||!isHome(page)||currentFilter!=='videos')return;activePage=page;activeVideos=getVideos(page);activeVideos.forEach(v=>{const card=v.closest('article.post-card');if(card)buildControls(card,v)});syncSound();}
function sync(){const page=[...document.querySelectorAll('.dashboard-center')].find(isHome);if(!page){activePage=null;activeVideos=[];return}if(page!==activePage||currentFilter==='videos')mount(page)}
window.addEventListener('wolvex:home-filter',e=>{currentFilter=e.detail?.filter||'all';if(currentFilter==='videos')setTimeout(()=>mount(e.detail?.page),0);else{activePage=null;activeVideos=[]}});
new MutationObserver(sync).observe(document.body,{childList:true,subtree:true});
sync();
