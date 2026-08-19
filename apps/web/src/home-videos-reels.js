let homePage=null;
let activeFilter='all';
let observer=null;
let resizeObserver=null;

function isHome(page){return page?.querySelector('.dashboard-kicker')?.textContent?.trim()==='HOME / PERSONAL FEED'}
function getVideoCards(page){return [...(page?.querySelectorAll('.feed-list article.post-card')||[])].filter(card=>card.querySelector('video.post-media'))}

function applyLayout(page){
  const feed=page?.querySelector('.feed-list');
  if(!feed)return;
  const cards=getVideoCards(page);
  feed.classList.toggle('home-videos-reels',activeFilter==='videos'&&cards.length>0);
  feed.classList.toggle('is-mobile',activeFilter==='videos'&&window.innerWidth<=820);
  cards.forEach((card,index)=>{
    if(activeFilter==='videos'){
      card.dataset.homeReel='true';
      card.dataset.homeReelIndex=String(index+1);
    }else{
      delete card.dataset.homeReel;
      delete card.dataset.homeReelIndex;
      card.removeAttribute('data-home-active');
    }
  });
}

function sync(){
  const candidate=[...document.querySelectorAll('.dashboard-center')].find(isHome);
  if(!candidate){homePage=null;return}
  if(candidate!==homePage)homePage=candidate;
  applyLayout(homePage);
}

window.addEventListener('wolvex:home-filter',event=>{
  const page=event.detail?.page;
  if(!page||!isHome(page))return;
  activeFilter=event.detail?.filter||'all';
  applyLayout(page);
});

observer=new MutationObserver(()=>{
  if(!homePage)return;
  const before=homePage.querySelectorAll('.feed-list article.post-card').length;
  const cards=homePage.querySelectorAll('.feed-list article.post-card');
  if(activeFilter==='videos'&&cards.length!==before)applyLayout(homePage);
});
observer.observe(document.body,{childList:true,subtree:true});
resizeObserver=new ResizeObserver(()=>{if(homePage&&activeFilter==='videos')applyLayout(homePage)});
resizeObserver.observe(document.documentElement);
sync();
