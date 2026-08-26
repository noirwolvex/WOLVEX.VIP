/* =============================================================================
   WOLVEX · HOME — CINEMA CHOREOGRAPHY
   Presentation-only motion layer for the authenticated Home feed.

   It reads the DOM that React and the existing home-* modules produce and adds
   nothing they depend on: every mutation is idempotent, guarded by an equality
   check, and re-applied after React re-renders. No handler is replaced, no node
   React owns is detached, and the `HOME / PERSONAL FEED` kicker that every other
   module uses to detect this page is never touched.
   ============================================================================= */
/* The art-direction layer is imported here rather than from a component: this is
   the last module in index.html, which puts this sheet last in the cascade, and
   last is where a layer that overrides ~10 earlier home-* sheets has to be. */
import './home-cinema.css';

const HOME_KICKER = 'HOME / PERSONAL FEED';
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let center = null, content = null, shell = null, hero = null;
let progress = null, io = null, rootObserver = null;
let scrollFrame = 0, syncFrame = 0, resizeFrame = 0;
const navBound = new WeakSet(), magnetBound = new WeakSet();

const isHome = (page) => page?.querySelector('.dashboard-kicker')?.textContent?.trim() === HOME_KICKER;
const findHome = () => [...document.querySelectorAll('.dashboard-center')].find(isHome) || null;
/* mirrors home-navigation.js `classify` exactly so the tab counts agree with
   the cards that filter actually reveals */
const classify = (card) => card.querySelector('video.post-media, video') ? 'videos'
  : card.querySelector('img.post-media') ? 'images' : 'phrases';

/* --- scroll progress ------------------------------------------------------- */
function ensureProgress() {
  if (progress?.isConnected) return progress;
  progress = document.getElementById('cine-progress');
  if (!progress) {
    progress = document.createElement('div');
    progress.id = 'cine-progress';
    progress.setAttribute('aria-hidden', 'true');
    progress.appendChild(document.createElement('i'));
    document.body.appendChild(progress);
  }
  return progress;
}
function removeProgress() { progress?.remove(); progress = null; }

function onScroll() {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    const doc = document.documentElement;
    const y = window.scrollY || doc.scrollTop || 0;
    const max = doc.scrollHeight - window.innerHeight;
    if (progress) progress.style.setProperty('--cine-p', max > 0 ? String(Math.min(1, y / max)) : '0');
    if (y > 24) doc.setAttribute('data-cine-scrolled', ''); else doc.removeAttribute('data-cine-scrolled');
    if (hero && !reduced()) hero.style.setProperty('--c-py', `${Math.max(-34, Math.min(34, y * 0.1)).toFixed(2)}px`);
  });
}

/* --- reveal choreography ---------------------------------------------------
   `.cine-r` only hides while `.dashboard-center[data-cine-reveal]` is set, and
   only this module sets it — so if the script never runs, nothing is hidden.
   Targets are wrappers, never the three elements whose transform is already
   owned by a rAF loop (story cards, publish form, room cards). */
const REVEAL = ['.cine-chapter', '.home-community-slot', '.rooms-panel', '.home-publish-slot', '.feed-list > article.post-card', '.cine-endcap'].join(',');

function reveal(el, delay) {
  if (delay > 0) el.style.setProperty('--cine-d', `${delay}ms`);
  el.classList.add('cine-in');
  if (el.matches('.rooms-panel')) countScore();
}

function ensureObserver() {
  if (io) return io;
  io = new IntersectionObserver((entries) => {
    entries.filter((entry) => entry.isIntersecting)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
      .forEach((entry, index) => { io.unobserve(entry.target); reveal(entry.target, Math.min(index, 5) * 68); });
  }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
  return io;
}

function observeReveals() {
  if (!center) return;
  const instant = reduced(), fold = (window.innerHeight || 0) * 0.94, onscreen = [];
  for (const el of center.querySelectorAll(REVEAL)) {
    if (el.dataset.cineObs === '1') continue;
    el.dataset.cineObs = '1';
    el.classList.add('cine-r');
    if (instant) { el.classList.add('cine-in'); continue; }
    const rect = el.getBoundingClientRect();
    if (rect.top < fold && rect.bottom > 0) onscreen.push(el); else ensureObserver().observe(el);
  }
  /* one frame hidden, then transition — the hide lands before the first paint
     of this subtree, so above-the-fold content animates instead of flashing */
  if (onscreen.length) requestAnimationFrame(() => onscreen.forEach((el, index) => reveal(el, Math.min(index, 6) * 68)));
}

/* --- score count-up --------------------------------------------------------
   Mutates the existing text node's value rather than replacing it, so React
   keeps the same node reference and can still update the score itself. Always
   settles on the original string, so any formatting React applied survives. */
function countScore() {
  const badge = center?.querySelector('.score-badge strong');
  const node = badge?.firstChild;
  if (!node || node.nodeType !== 3) return;
  const raw = node.nodeValue || '';
  const target = Number(raw.replace(/[^\d.-]/g, ''));
  if (!Number.isFinite(target) || target <= 0) return;
  if (badge.dataset.cineCounted === raw) return;
  badge.dataset.cineCounted = raw;
  if (reduced()) return;
  const grouped = raw.includes(','), start = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - start) / 940);
    if (node.nodeValue !== raw && badge.dataset.cineCounted !== raw) return;
    const value = Math.round(target * (1 - (1 - p) ** 3));
    node.nodeValue = p < 1 ? (grouped ? value.toLocaleString() : String(value)) : raw;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* --- the lens (filter rail) -------------------------------------------------
   The rail is rebuilt from scratch whenever React swaps `.dashboard-center`
   (home-navigation.js remounts its nav after every such swap), and for a frame
   or two after that the buttons still measure 0 — then they change size again
   when the display font arrives. Measuring once therefore left the lens either
   invisible or pinned to a stale width until the next click. So: retry while
   the rail is unlaid-out, and let a ResizeObserver re-measure for every later
   reflow (font swap, breakpoint, badge text). */
let indicatorFrame = 0, indicatorTries = 0;
const railObserver = typeof ResizeObserver === 'function' ? new ResizeObserver((entries) => {
  for (const entry of entries) {
    const nav = entry.target.closest('.home-page-nav');
    if (!nav || !nav.isConnected) { railObserver.unobserve(entry.target); continue; }
    syncIndicator(nav);
  }
}) : null;

function syncIndicator(nav) {
  const active = nav.querySelector('[data-home-filter].active') || nav.querySelector('[data-home-filter][aria-selected="true"]');
  if (!active || !active.offsetWidth) {
    nav.style.setProperty('--cine-ind-o', '0');
    if (active && !indicatorFrame && indicatorTries < 40) indicatorFrame = requestAnimationFrame(() => {
      indicatorFrame = 0; indicatorTries += 1;
      if (nav.isConnected) syncIndicator(nav);
    });
    return;
  }
  indicatorTries = 0;
  nav.style.setProperty('--cine-ind-w', `${active.offsetWidth}px`);
  nav.style.setProperty('--cine-ind-x', `${active.offsetLeft}px`);
  nav.style.setProperty('--cine-ind-o', '1');
}

/* manual activation: arrows move focus only, so Enter/Space stays the commit —
   arrowing onto LONG VIDEO must not navigate the page out from under the user */
function bindNav(nav) {
  if (navBound.has(nav)) return;
  navBound.add(nav);
  nav.addEventListener('keydown', (event) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    const tabs = [...nav.querySelectorAll('button[role="tab"]')];
    const index = tabs.indexOf(document.activeElement);
    if (index < 0) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
      : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    tabs[next].focus();
  });
  nav.addEventListener('click', () => requestAnimationFrame(() => syncIndicator(nav)));
  if (railObserver) { railObserver.observe(nav); for (const tab of nav.querySelectorAll('button[role="tab"]')) railObserver.observe(tab); }
}

/* Counts use the same classification as home-navigation.js, so the badge can
   never disagree with what the filter actually reveals. Writes only on change:
   `mount()` bails out early while its nav is still connected, so a span added
   inside a button cannot start a rebuild loop. */
function syncNav() {
  const nav = center?.querySelector('.home-page-nav');
  if (!nav) return;
  const feed = center.querySelector('.feed-list');
  const cards = feed ? [...feed.querySelectorAll('article.post-card')] : [];
  const tally = { all: cards.length, images: 0, videos: 0, phrases: 0 };
  for (const card of cards) {
    const type = card.dataset.homeCardType || classify(card);
    if (type in tally) tally[type] += 1;
  }
  for (const button of nav.querySelectorAll('[data-home-filter]')) {
    const key = button.dataset.homeFilter;
    if (!(key in tally)) continue;
    let badge = button.querySelector('.cine-count');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'cine-count';
      button.appendChild(badge);
    }
    const value = String(tally[key]), empty = tally[key] === 0 ? '1' : '0';
    if (badge.textContent !== value) badge.textContent = value;
    if (badge.dataset.empty !== empty) badge.dataset.empty = empty;
  }
  bindNav(nav);
  syncIndicator(nav);
}

/* --- magnetic primary action ------------------------------------------------ */
function bindMagnet(button) {
  if (magnetBound.has(button)) return;
  magnetBound.add(button);
  let frame = 0, x = 0, y = 0;
  button.addEventListener('pointermove', (event) => {
    if (reduced()) return;
    const rect = button.getBoundingClientRect();
    if (!rect.width) return;
    x = ((event.clientX - rect.left) / rect.width - 0.5) * 7;
    y = ((event.clientY - rect.top) / rect.height - 0.5) * 4;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      button.style.setProperty('--cine-mx', `${x.toFixed(2)}px`);
      button.style.setProperty('--cine-my', `${y.toFixed(2)}px`);
    });
  });
  const settle = () => {
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    button.style.setProperty('--cine-mx', '0px');
    button.style.setProperty('--cine-my', '0px');
  };
  button.addEventListener('pointerleave', settle);
  button.addEventListener('blur', settle);
}

/* --- like burst -------------------------------------------------------------
   Armed on pointerdown, and only when the post is not already liked, so the
   ring reads as confirmation of a new like rather than firing on page load or
   on un-like. Purely additive: React's onClick is untouched. */
document.addEventListener('pointerdown', (event) => {
  if (reduced() || !center) return;
  const target = event.target instanceof Element ? event.target : null;
  const button = target?.closest('.explore-interaction-button[aria-pressed]');
  if (!button || !center.contains(button) || button.getAttribute('aria-pressed') === 'true') return;
  button.classList.remove('cine-burst');
  void button.offsetWidth;
  button.classList.add('cine-burst');
}, { passive: true, capture: true });
document.addEventListener('animationend', (event) => {
  if (event.animationName === 'cineBurst') event.target?.classList?.remove('cine-burst');
}, true);

/* --- stage wiring ----------------------------------------------------------- */
function teardown() {
  for (const el of [shell, content, center]) {
    if (!el?.isConnected) continue;
    delete el.dataset.cine;
    delete el.dataset.cineReveal;
  }
  center = content = shell = hero = null;
  io?.disconnect(); io = null;
  removeProgress();
  document.documentElement.removeAttribute('data-cine-scrolled');
}

function sync() {
  syncFrame = 0;
  const page = findHome();
  if (!page) { if (center) teardown(); return; }
  center = page;
  content = page.closest('.dashboard-content');
  shell = page.closest('.dashboard-shell');
  hero = page.querySelector('.home-heading-identity');
  const view = page.querySelector('.home-videos-reels') ? 'reels' : 'feed';
  for (const el of [shell, content, page]) if (el && el.dataset.cine !== view) el.dataset.cine = view;
  ensureProgress();
  if (view === 'feed') {
    if (page.dataset.cineReveal !== '1') page.dataset.cineReveal = '1';
    observeReveals();
    syncNav();
    const publish = page.querySelector('.home-publish-btn');
    if (publish) bindMagnet(publish);
  } else if (page.dataset.cineReveal) delete page.dataset.cineReveal;
  onScroll();
}

/* rAF does not run while the document is hidden — a background tab, or a
   preview pane that is not compositing — and the handle stored here would then
   latch the module inert for good: every later queue() sees a frame pending
   that never arrives, so a visibilitychange cannot recover it. A timer, which
   does run when hidden, is the way out. */
function queue() {
  if (syncFrame) return;
  syncFrame = requestAnimationFrame(sync);
  setTimeout(() => { if (syncFrame) { cancelAnimationFrame(syncFrame); sync(); } }, 300);
}

/* --- boot -------------------------------------------------------------------
   childList-only observation: every write this module makes is an attribute or
   a guarded text change, and the one node it inserts (`.cine-count`) is only
   created when absent — so the observer cannot feed itself. */
function boot() {
  const root = document.getElementById('root');
  if (root && !rootObserver) {
    rootObserver = new MutationObserver(queue);
    rootObserver.observe(root, { childList: true, subtree: true });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      const nav = center?.querySelector('.home-page-nav');
      if (nav) syncIndicator(nav);
      onScroll();
    });
  }, { passive: true });
  /* the ambient layers are decorative; stop paying for them off-screen */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) document.documentElement.setAttribute('data-cine-idle', '');
    else document.documentElement.removeAttribute('data-cine-idle');
  });
  window.addEventListener('wolvex:home-filter', () => queue());
  document.fonts?.ready?.then(() => { const nav = center?.querySelector('.home-page-nav'); if (nav) syncIndicator(nav); });
  queue();
  for (const delay of [60, 260, 760, 1500]) setTimeout(queue, delay);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
else boot();
window.addEventListener('load', queue);
window.addEventListener('hashchange', queue);
