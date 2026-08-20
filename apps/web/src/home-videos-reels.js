const FILTER_STORAGE_KEY = 'wolvex:home-active-filter';
const VALID_FILTERS = new Set(['all', 'images', 'videos', 'phrases', 'saved']);

let activeFilter = 'all';
let currentPage = null;
let rootObserver = null;
let syncQueued = false;

function isHome(page) {
  return page?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED';
}

function readStoredFilter() {
  try {
    const stored = window.localStorage.getItem(FILTER_STORAGE_KEY);
    return VALID_FILTERS.has(stored) ? stored : 'all';
  } catch {
    return 'all';
  }
}

function getVideoCards(page) {
  return [...(page?.querySelectorAll('.feed-list article.post-card') || [])]
    .filter((card) => card.querySelector('video.post-media'));
}

function applyVideoLayout(page) {
  if (!page || !isHome(page)) return;

  const feed = page.querySelector('.feed-list');
  if (!feed) return;

  const cards = getVideoCards(page);
  const enabled = activeFilter === 'videos' && cards.length > 0;

  feed.classList.toggle('home-videos-reels', enabled);
  feed.classList.toggle('is-mobile', enabled && window.innerWidth <= 820);

  cards.forEach((card, index) => {
    if (enabled) {
      if (card.dataset.homeReel !== 'true') card.dataset.homeReel = 'true';
      const reelIndex = String(index + 1);
      if (card.dataset.homeReelIndex !== reelIndex) card.dataset.homeReelIndex = reelIndex;
    } else {
      delete card.dataset.homeReel;
      delete card.dataset.homeReelIndex;
      card.removeAttribute('data-home-active');
    }
  });
}

function syncHomeVideoLayout() {
  const page = [...document.querySelectorAll('.dashboard-center')].find(isHome);
  if (!page) return;

  currentPage = page;
  const pageFilter = page.dataset.homeFilter;
  activeFilter = VALID_FILTERS.has(pageFilter) ? pageFilter : readStoredFilter();
  applyVideoLayout(page);
}

function queueSync() {
  if (syncQueued) return;
  syncQueued = true;
  requestAnimationFrame(() => {
    syncQueued = false;
    syncHomeVideoLayout();
  });
}

function handleFilter(event) {
  const page = event.detail?.page;
  if (!page || !isHome(page)) return;

  currentPage = page;
  activeFilter = VALID_FILTERS.has(event.detail?.filter) ? event.detail.filter : 'all';
  applyVideoLayout(page);
}

window.addEventListener('wolvex:home-filter', handleFilter);
window.addEventListener('load', queueSync, { once: true });
window.addEventListener('pageshow', queueSync);
window.addEventListener('hashchange', queueSync);
window.addEventListener('popstate', queueSync);
window.addEventListener('resize', () => {
  if (currentPage && activeFilter === 'videos') {
    currentPage.querySelector('.feed-list')?.classList.toggle('is-mobile', window.innerWidth <= 820);
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') queueSync();
});

document.addEventListener('DOMContentLoaded', () => {
  queueSync();
  [50, 250, 750, 1500].forEach((delay) => setTimeout(queueSync, delay));

  const root = document.getElementById('root');
  if (root && !rootObserver) {
    rootObserver = new MutationObserver(queueSync);
    rootObserver.observe(root, { childList: true, subtree: true });
  }
});
