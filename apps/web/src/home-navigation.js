const HOME_FILTERS = [
  ['all', '01', 'ALL'],
  ['posts', '02', 'POSTS'],
  ['images', '03', 'IMAGES'],
  ['videos', '04', 'VIDEOS'],
  ['phrases', '05', 'PHRASES'],
];

let mounted = null;
let nav = null;
let observer = null;

function isHome(page) {
  return page?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED';
}

function classify(card) {
  if (card.querySelector('video.post-media, video')) return 'videos';
  if (card.querySelector('img.post-media')) return 'images';
  return 'phrases';
}

function applyFilter(page, filter) {
  const feed = page.querySelector('.feed-list');
  if (!feed) return;
  const cards = [...feed.querySelectorAll('article.post-card')];
  cards.forEach((card) => {
    const type = classify(card);
    const visible = filter === 'all' || filter === 'posts' || filter === type;
    card.style.display = visible ? '' : 'none';
  });
  nav?.querySelectorAll('[data-home-filter]').forEach((button) => {
    button.classList.toggle('active', button.dataset.homeFilter === filter);
  });
}

function mount(page) {
  if (mounted === page && nav) return;
  mounted = page;
  nav?.remove();

  nav = document.createElement('nav');
  nav.className = 'home-page-nav';
  nav.setAttribute('aria-label', 'Home feed filters');
  nav.innerHTML = HOME_FILTERS.map(([key, index, label]) => `
    <button type="button" data-home-filter="${key}">
      <span class="home-nav-index">${index}</span>
      <span class="home-nav-label">${label}</span>
      <span class="home-nav-glow" aria-hidden="true"></span>
    </button>
  `).join('');

  nav.querySelectorAll('[data-home-filter]').forEach((button) => {
    button.addEventListener('click', () => applyFilter(page, button.dataset.homeFilter));
  });

  const heading = page.querySelector('.dashboard-heading');
  if (heading) heading.insertAdjacentElement('afterend', nav);
  else page.prepend(nav);
  applyFilter(page, 'all');
}

function sync() {
  const pages = [...document.querySelectorAll('.dashboard-center')];
  const page = pages.find(isHome);
  if (!page) {
    if (mounted) {
      nav?.remove();
      nav = null;
      mounted = null;
    }
    return;
  }
  mount(page);
}

observer = new MutationObserver(sync);
observer.observe(document.body, { childList: true, subtree: true });
sync();
