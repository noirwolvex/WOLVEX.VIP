let activePage=null;
let activeFilter='all';
let backButton=null;

function isHome(page){return page?.querySelector('.dashboard-kicker')?.textContent?.trim()==='HOME / PERSONAL FEED'}
function getFeed(page){return page?.querySelector('.feed-list')||null}
function dispatchHomeFilter(page,filter){window.dispatchEvent(new CustomEvent('wolvex:home-filter',{detail:{page,filter}}))}
function goHome(){if(!activePage)return;activeFilter='all';dispatchHomeFilter(activePage,'all');getFeed(activePage)?.scrollTo({top:0,behavior:'smooth'});window.scrollTo({top:0,behavior:'smooth'})}
function ensureBackButton(page){const feed=getFeed(page);if(!feed||activeFilter!=='videos')return;page.querySelectorAll('.home-videos-back-button').forEach(node=>node.remove());const existing=page.querySelector('[data-home-videos-back-compact]');if(existing){backButton=existing;return}backButton?.remove();backButton=document.createElement('button');backButton.type='button';backButton.className='home-videos-back-compact';backButton.dataset.homeVideosBackCompact='true';backButton.setAttribute('aria-label','Back to Home');backButton.title='Back to Home';backButton.innerHTML='<span class="home-videos-back-compact-icon" aria-hidden="true">←</span>';backButton.addEventListener('click',goHome);page.appendChild(backButton)}
function apply(page,filter){if(!page||!isHome(page))return;activePage=page;activeFilter=filter||'all';if(activeFilter==='videos')ensureBackButton(page);else{page.querySelectorAll('[data-home-videos-back-compact], .home-videos-back-button').forEach(node=>node.remove());backButton=null}}
window.addEventListener('wolvex:home-filter',event=>{const page=event.detail?.page;if(!page||!isHome(page))return;apply(page,event.detail?.filter||'all')});
function boot(){const page=[...document.querySelectorAll('.dashboard-center')].find(isHome);if(!page)return;activePage=page;activeFilter=page.dataset.homeFilter||'all';apply(page,activeFilter)}
document.addEventListener('DOMContentLoaded',boot);window.addEventListener('load',boot);
