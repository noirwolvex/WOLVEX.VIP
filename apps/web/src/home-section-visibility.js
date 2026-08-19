let currentPage = null;
let currentFilter = 'all';

function isHome(page) {
  return page?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED';
}

function apply(page, filter = currentFilter) {
  if (!page || !isHome(page)) return;
  currentPage = page;
  currentFilter = filter || 'all';
  const homeOnly = currentFilter === 'all';
  const rooms = page.querySelector('.rooms-panel');
  const composer = page.querySelector('.composer-card');

  [rooms, composer].forEach((element) => {
    if (!element) return;
    element.classList.toggle('home-context-visible', homeOnly);
    element.classList.toggle('home-context-hidden', !homeOnly);
    element.setAttribute('aria-hidden', String(!homeOnly));
  });
}

window.addEventListener('wolvex:home-filter', (event) => {
  const page = event.detail?.page;
  if (!page || !isHome(page)) return;
  apply(page, event.detail?.filter || 'all');
});

document.addEventListener('DOMContentLoaded', () => {
  const find = () => {
    const page = [...document.querySelectorAll('.dashboard-center')].find(isHome);
    if (page) apply(page, currentFilter);
  };
  [0, 100, 300, 800, 1500].forEach((delay) => setTimeout(find, delay));
});