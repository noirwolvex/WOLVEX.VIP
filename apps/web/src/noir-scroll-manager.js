const ROUTE_PREFIX = '#/';
let lastRoute = null;
let resetTimer = null;

function currentRoute() {
  const hash = window.location.hash || '#/';
  return hash.startsWith(ROUTE_PREFIX) ? hash.split('?')[0] : '#/';
}

function resetScrollPosition() {
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;

  const roots = document.querySelectorAll('main, [data-scroll-container], .route-scroll-container');
  roots.forEach((element) => {
    if (element instanceof HTMLElement && element.scrollTop > 0) element.scrollTop = 0;
  });

  const elements = document.querySelectorAll('*');
  for (const element of elements) {
    if (!(element instanceof HTMLElement) || element === document.body || element === document.documentElement) continue;
    if (element.scrollHeight <= element.clientHeight || element.scrollTop <= 0) continue;
    const overflowY = getComputedStyle(element).overflowY;
    if (overflowY === 'auto' || overflowY === 'scroll') element.scrollTop = 0;
  }
}

function scheduleReset() {
  const route = currentRoute();
  if (route === lastRoute) return;
  lastRoute = route;
  clearTimeout(resetTimer);
  resetTimer = setTimeout(() => {
    resetScrollPosition();
    requestAnimationFrame(() => resetScrollPosition());
    setTimeout(resetScrollPosition, 80);
  }, 0);
}

window.addEventListener('hashchange', scheduleReset, { passive: true });
window.addEventListener('popstate', scheduleReset, { passive: true });
document.addEventListener('DOMContentLoaded', scheduleReset, { once: true });
window.addEventListener('pageshow', scheduleReset, { passive: true });
scheduleReset();
