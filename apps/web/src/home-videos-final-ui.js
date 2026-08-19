let soundEnabled = false;
let boundHome = null;
let boundVideos = [];
let soundToast = null;

function isHome(page){return page?.querySelector('.dashboard-kicker')?.textContent?.trim()==='HOME / PERSONAL FEED'}
function videosIn(page){return [...(page?.querySelectorAll('.feed-list video.post-media')||[])];}

function syncSoundButton(video, enabled){
  const button = video?.closest('article.post-card')?.querySelector('[data-home-sound]');
  if(!button) return;
  button.textContent = enabled ? '🔊' : '🔇';
  button.setAttribute('aria-label', enabled ? 'Mute videos' : 'Enable sound');
  button.setAttribute('aria-pressed', String(enabled));
}

function showSoundHint(){
  if(soundToast) soundToast.remove();
  soundToast=document.createElement('div');
  soundToast.className='home-sound-hint';
  soundToast.textContent='Sound enabled for all videos';
  document.body.appendChild(soundToast);
  requestAnimationFrame(()=>soundToast?.classList.add('is-visible'));
  setTimeout(()=>{soundToast?.classList.remove('is-visible');setTimeout(()=>soundToast?.remove(),220)},1100);
}

function setSound(enabled, sourceVideo=null){
  soundEnabled=enabled;
  boundVideos.forEach(v=>{
    v.muted=!enabled;
    v.defaultMuted=!enabled;
    if(enabled) v.removeAttribute('muted'); else v.setAttribute('muted','');
    syncSoundButton(v, enabled);
  });
  if(enabled){
    const active=sourceVideo||current();
    if(active){try{const p=active.play(); if(p?.catch)p.catch(()=>{})}catch{}}
    showSoundHint();
  }
}

function applySound(video){
  video.muted=!soundEnabled;
  video.defaultMuted=!soundEnabled;
  if(soundEnabled) video.removeAttribute('muted'); else video.setAttribute('muted','');
  syncSoundButton(video,soundEnabled);
}

function play(video){
  applySound(video);
  video.playsInline=true;
  video.autoplay=true;
  video.loop=true;
  try{if(video.readyState<2)video.load();}catch{}
  const p=video.play();
  if(p?.catch)p.catch(()=>{});
}

function pauseOthers(active){boundVideos.forEach(v=>{if(v!==active){try{v.pause()}catch{}}})}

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

function activate(v){
  if(!v)return;
  pauseOthers(v);
  boundVideos.forEach(x=>x.closest('article.post-card')?.toggleAttribute('data-home-active',x===v));
  play(v);
}

function ensureSoundButton(card,video){
  if(card.querySelector('[data-home-sound]')) return;
  const row=card.querySelector('.explore-interaction-row');
  if(!row)return;
  const button=document.createElement('button');
  button.type='button';
  button.className='explore-interaction-button home-video-sound-button';
  button.dataset.homeSound='true';
  button.setAttribute('aria-pressed',String(soundEnabled));
  button.setAttribute('aria-label',soundEnabled?'Mute videos':'Enable sound');
  button.textContent=soundEnabled?'🔊':'🔇';
  button.addEventListener('click',(event)=>{
    event.preventDefault();
    event.stopPropagation();
    setSound(!soundEnabled,video);
  });
  row.prepend(button);
}

function mount(page){
  boundHome=page;
  boundVideos=videosIn(page);
  if(!boundVideos.length)return;
  boundVideos.forEach(v=>{
    applySound(v);
    v.setAttribute('playsinline','');
    v.setAttribute('webkit-playsinline','');
    v.setAttribute('autoplay','');
    v.controls=true;
    const card=v.closest('article.post-card');
    if(card)ensureSoundButton(card,v);
    if(v.dataset.homeUiBound)return;
    v.dataset.homeUiBound='true';
    v.addEventListener('click',()=>{if(v.paused)play(v)});
    v.addEventListener('volumechange',()=>{
      if(v.muted===false){setSound(true,v);}
      else if(soundEnabled){soundEnabled=false;boundVideos.forEach(x=>syncSoundButton(x,false));}
    });
    v.addEventListener('loadeddata',()=>{if(v===current())activate(v)});
  });
  let feed=page.querySelector('.feed-list');
  if(feed&&!feed.dataset.homeFinalScroll){
    feed.dataset.homeFinalScroll='true';
    feed.addEventListener('scroll',()=>{requestAnimationFrame(()=>activate(current()))},{passive:true});
  }
  const active=current()||boundVideos[0];
  requestAnimationFrame(()=>activate(active));
  setTimeout(()=>activate(active),150);
}

function sync(){
  const page=[...document.querySelectorAll('.dashboard-center')].find(isHome);
  if(!page){boundHome=null;boundVideos=[];return}
  if(page!==boundHome)mount(page);
}

window.addEventListener('wolvex:home-filter',e=>{
  if(!e.detail?.page||!isHome(e.detail.page))return;
  if(e.detail.filter==='videos')setTimeout(()=>mount(e.detail.page),0);
  else{boundVideos=[];boundHome=null;}
});

new MutationObserver(sync).observe(document.body,{childList:true,subtree:true});
sync();
