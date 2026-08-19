let soundEnabled = false;
let boundHome = null;
let boundVideos = [];

function isHome(page){return page?.querySelector('.dashboard-kicker')?.textContent?.trim()==='HOME / PERSONAL FEED'}
function videosIn(page){return [...(page?.querySelectorAll('.feed-list video.post-media')||[])];}
function setSound(enabled){soundEnabled=enabled;boundVideos.forEach(v=>{v.muted=!enabled;v.defaultMuted=!enabled;v.setAttribute('muted',String(!enabled));v.dispatchEvent(new Event('home:sound-change'))})}
function applySound(video){video.muted=!soundEnabled;video.defaultMuted=!soundEnabled;if(soundEnabled)video.removeAttribute('muted');else video.setAttribute('muted','')}
function play(video){applySound(video);video.playsInline=true;video.autoplay=true;video.loop=true;try{if(video.readyState<2)video.load();}catch{};const p=video.play();if(p?.catch)p.catch(()=>{});}
function pauseOthers(active){boundVideos.forEach(v=>{if(v!==active){try{v.pause()}catch{}}})}
function current(){const feed=boundHome?.querySelector('.feed-list');if(!feed)return null;const fr=feed.getBoundingClientRect();const cy=fr.top+fr.height/2;let best=null,d=Infinity;boundVideos.forEach(v=>{const c=v.closest('article.post-card');if(!c)return;const r=c.getBoundingClientRect();if(r.bottom<=fr.top||r.top>=fr.bottom)return;const dd=Math.abs((r.top+r.height/2)-cy);if(dd<d){d=dd;best=v}});return best}
function activate(v){if(!v)return;pauseOthers(v);boundVideos.forEach(x=>x.closest('article.post-card')?.toggleAttribute('data-home-active',x===v));play(v)}
function mount(page){boundHome=page;boundVideos=videosIn(page);if(!boundVideos.length)return;boundVideos.forEach(v=>{applySound(v);v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');v.setAttribute('autoplay','');v.controls=true;if(v.dataset.homeUiBound)return;v.dataset.homeUiBound='true';v.addEventListener('click',()=>{if(v.paused)play(v)});v.addEventListener('volumechange',()=>{if(v.muted===false){soundEnabled=true;boundVideos.forEach(x=>applySound(x))}});v.addEventListener('loadeddata',()=>{if(v===current())activate(v)})});
let feed=page.querySelector('.feed-list');if(feed&&!feed.dataset.homeFinalScroll){feed.dataset.homeFinalScroll='true';feed.addEventListener('scroll',()=>{requestAnimationFrame(()=>activate(current()))},{passive:true})}
const active=current()||boundVideos[0];requestAnimationFrame(()=>activate(active));setTimeout(()=>activate(active),150)}
function sync(){const page=[...document.querySelectorAll('.dashboard-center')].find(isHome);if(!page){boundHome=null;boundVideos=[];return}if(page!==boundHome)mount(page)}
window.addEventListener('wolvex:home-filter',e=>{if(!e.detail?.page||!isHome(e.detail.page))return;if(e.detail.filter==='videos'){setTimeout(()=>mount(e.detail.page),0)}else{boundVideos=[];boundHome=null}})
window.addEventListener('pointerdown',()=>{if(!soundEnabled)return;}, {passive:true});
new MutationObserver(sync).observe(document.body,{childList:true,subtree:true});sync();
