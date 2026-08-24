const ROUTE_PREFIX = '#/';
let lastRoute = null;
let resetTimer = null;
let mutationTimer = null;
let observer = null;

function currentRoute() {
  const hash = window.location.hash || '#/';
  return hash.startsWith(ROUTE_PREFIX) ? hash.split('?')[0] : '#/';
}

function resetElementScroll(element) {
  if (!(element instanceof HTMLElement)) return;
  if (element === document.body || element === document.documentElement) return;
  if (element.scrollTop <= 0) return;
  const overflowY = getComputedStyle(element).overflowY;
  const isScrollable = element.scrollHeight > element.clientHeight || overflowY === 'auto' || overflowY === 'scroll';
  if (isScrollable) element.scrollTop = 0;
}

function resetScrollPosition() {
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;

  const roots = document.querySelectorAll('main, [data-scroll-container], .route-scroll-container');
  roots.forEach(resetElementScroll);

  document.querySelectorAll('*').forEach(resetElementScroll);
}

function forceResetAfterRender() {
  clearTimeout(resetTimer);
  resetScrollPosition();
  requestAnimationFrame(() => {
    resetScrollPosition();
    requestAnimationFrame(() => resetScrollPosition());
  });
  setTimeout(resetScrollPosition, 50);
  setTimeout(resetScrollPosition, 150);
  setTimeout(resetScrollPosition, 350);
}

function scheduleReset(force = false) {
  const route = currentRoute();
  if (!force && route === lastRoute) return;
  lastRoute = route;
  clearTimeout(resetTimer);
  resetTimer = setTimeout(forceResetAfterRender, 0);
}

window.addEventListener('hashchange', () => scheduleReset(true), { passive: true });
window.addEventListener('popstate', () => scheduleReset(true), { passive: true });
document.addEventListener('DOMContentLoaded', () => scheduleReset(true), { once: true });
window.addEventListener('pageshow', () => scheduleReset(true), { passive: true });

observer = new MutationObserver(() => {
  const route = currentRoute();
  if (route !== lastRoute) {
    scheduleReset(true);
    return;
  }
  clearTimeout(mutationTimer);
  mutationTimer = setTimeout(() => {
    if (location.hash === route) resetScrollPosition();
  }, 0);
});

observer.observe(document.body, { childList: true, subtree: true });
scheduleReset(true);
