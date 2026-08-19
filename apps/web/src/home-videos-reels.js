let activeFilter = 'all';
let currentPage = null;

function isHome(page) {
  return page?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED';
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

function handleFilter(event) {
  const page = event.detail?.page;
  if (!page || !isHome(page)) return;

  currentPage = page;
  activeFilter = event.detail?.filter || 'all';
  applyVideoLayout(page);
}

window.addEventListener('wolvex:home-filter', handleFilter);

window.addEventListener('resize', () => {
  if (currentPage && activeFilter === 'videos') {
    currentPage.querySelector('.feed-list')?.classList.toggle('is-mobile', window.innerWidth <= 820);
  }
});

document.addEventListener('DOMContentLoaded', () => {
  const page = [...document.querySelectorAll('.dashboard-center')].find(isHome);
  if (page) {
    currentPage = page;
    applyVideoLayout(page);
  }
});
