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
let selectedFilter = 'all';
let applying = false;

function isHome(page) {
  return page?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED';
}

function classify(card) {
  const video = card.querySelector('.post-media[controls], video.post-media, video');
  if (video) return 'videos';
  const image = card.querySelector('.post-media[src], img.post-media, img');
  if (image) return 'images';
  return 'phrases';
}

function setActiveButton(filter) {
  nav?.querySelectorAll('[data-home-filter]').forEach((button) => {
    const active = button.dataset.homeFilter === filter;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
  });
}

function applyVisibleFilter(page, filter) {
  const feed = page?.querySelector('.feed-list');
  if (!feed || applying) return;
  applying = true;
  page.dataset.homeFilter = filter;
  const cards = [...feed.querySelectorAll('article.post-card')];

  if (filter !== 'saved') {
    cards.forEach((card) => {
      const type = classify(card);
      const visible = filter === 'all' || type === filter;
      card.style.display = visible ? '' : 'none';
      card.dataset.homeCardType = type;
    });
  }

  setActiveButton(filter);
  applying = false;
}

function dispatchFilter(page, filter) {
  window.dispatchEvent(new CustomEvent('wolvex:home-filter', { detail: { page, filter } }));
}

function applyFilter(page, filter) {
  selectedFilter = filter;
  applyVisibleFilter(page, filter);
  dispatchFilter(page, filter);

  // React may re-render the feed immediately after an interaction.
  // Re-apply the selected filter after that render without changing the data source.
  queueMicrotask(() => applyVisibleFilter(page, selectedFilter));
  requestAnimationFrame(() => applyVisibleFilter(page, selectedFilter));
  setTimeout(() => applyVisibleFilter(page, selectedFilter), 0);
}

function mount(page) {
  if (mounted === page && nav) {
    applyVisibleFilter(page, selectedFilter);
    return;
  }
  mounted = page;
  nav?.remove();

  nav = document.createElement('nav');
  nav.className = 'home-page-nav';
  nav.setAttribute('aria-label', 'Home feed filters');
  nav.setAttribute('role', 'tablist');
  nav.innerHTML = HOME_FILTERS.map(([key, index, label, icon, description]) => `
    <button type="button" role="tab" data-home-filter="${key}" aria-selected="${key === selectedFilter}" title="${description}">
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

  applyFilter(page, selectedFilter);
}

function sync() {
  const page = [...document.querySelectorAll('.dashboard-center')].find(isHome);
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

observer = new MutationObserver(() => {
  const page = mounted;
  if (!page || !isHome(page)) {
    sync();
    return;
  }
  // Only enforce the currently selected filter when the feed is re-rendered.
  applyVisibleFilter(page, selectedFilter);
});
observer.observe(document.body, { childList: true, subtree: true });
sync();
