const HOME_FILTERS = [
  ['all', '01', 'ALL', '◈', 'Everything'],
  ['images', '02', 'IMAGES', '▧', 'Visual posts'],
  ['videos', '03', 'VIDEOS', '▶', 'Short-form video'],
  ['phrases', '04', 'PHRASES', 'Aa', 'Text & ideas'],
  ['saved', '05', 'SAVED', '☆', 'Your bookmarks'],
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

function dispatchFilter(page, filter) {
  window.dispatchEvent(new CustomEvent('wolvex:home-filter', { detail: { page, filter } }));
}

function applyFilter(page, filter) {
  const feed = page.querySelector('.feed-list');
  if (!feed) return;
  page.dataset.homeFilter = filter;
  const cards = [...feed.querySelectorAll('article.post-card')];
  if (filter !== 'saved') {
    cards.forEach((card) => {
      const type = classify(card);
      card.style.display = filter === 'all' || filter === type ? '' : 'none';
    });
  }
  nav?.querySelectorAll('[data-home-filter]').forEach((button) => {
    const active = button.dataset.homeFilter === filter;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
  });
  dispatchFilter(page, filter);
}

function mount(page) {
  if (mounted === page && nav) return;
  mounted = page;
  nav?.remove();

  nav = document.createElement('nav');
  nav.className = 'home-page-nav';
  nav.setAttribute('aria-label', 'Home feed filters');
  nav.setAttribute('role', 'tablist');
  nav.innerHTML = HOME_FILTERS.map(([key, index, label, icon, description]) => `
    <button type="button" role="tab" data-home-filter="${key}" aria-selected="false" title="${description}">
      <span class="home-nav-index">${index}</span>
      <span class="home-nav-icon" aria-hidden="true">${icon}</span>
      <span class="home-nav-copy">
        <span class="home-nav-label">${label}</span>
        <span class="home-nav-description">${description}</span>
      </span>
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
