/* WOLVEX HOME — creative motion layer.
   Progressive enhancement only: injects the hero's ambient decoration and
   feeds pointer position into CSS custom properties for the spotlight/tilt.
   Every visual state still resolves without this file (see home-creative-luxe.css). */

const TICKER_WORDS = ['SOCIAL', 'CREATOR', 'FREELANCE', 'EDUCATION', 'ARTIFICIAL INTELLIGENCE', 'DEVELOPER', 'NOIR WOLVEX'];
const SPOTLIGHT_TARGETS = '.feed-list > article.post-card, .rooms-list > article.room-card';
const TILT_MAX = 4;

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let rootObserver = null;
let pointerFrame = 0;
let pendingPointer = null;

function isHome(page) {
  return page?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED';
}

function findHome() {
  return [...document.querySelectorAll('.dashboard-center')].find(isHome) || null;
}

function buildOrbits() {
  const orbits = document.createElement('div');
  orbits.className = 'lux-orbits';
  orbits.setAttribute('aria-hidden', 'true');
  orbits.innerHTML = '<i class="lux-orb o1"></i><i class="lux-orb o2"></i><i class="lux-orb o3"></i>';
  return orbits;
}

function buildTicker() {
  const ticker = document.createElement('div');
  ticker.className = 'lux-ticker';
  ticker.setAttribute('aria-hidden', 'true');
  const track = `<div class="lux-ticker-track">${TICKER_WORDS.map((w) => `<span>${w}</span>`).join('')}</div>`;
  ticker.innerHTML = track + track; // two identical tracks = seamless loop
  return ticker;
}

function decorateHero(page) {
  const hero = page.querySelector('.home-heading-identity');
  if (!hero || page.querySelector('.home-videos-reels')) return;
  if (!hero.querySelector(':scope > .lux-orbits')) hero.prepend(buildOrbits());
  if (!hero.querySelector(':scope > .lux-ticker')) hero.append(buildTicker());
}

function clearCard(card) {
  card.style.removeProperty('--lux-x');
  card.style.removeProperty('--lux-y');
  card.style.removeProperty('--lux-tx');
  card.style.removeProperty('--lux-ty');
}

function applyPointer() {
  pointerFrame = 0;
  const event = pendingPointer;
  pendingPointer = null;
  if (!event) return;

  const card = event.target instanceof Element ? event.target.closest(SPOTLIGHT_TARGETS) : null;
  if (!card) return;

  const page = card.closest('.dashboard-center');
  if (!isHome(page)) return;

  const box = card.getBoundingClientRect();
  if (!box.width || !box.height) return;

  const px = (event.clientX - box.left) / box.width;
  const py = (event.clientY - box.top) / box.height;
  card.style.setProperty('--lux-x', `${(px * 100).toFixed(2)}%`);
  card.style.setProperty('--lux-y', `${(py * 100).toFixed(2)}%`);

  if (card.classList.contains('room-card') && !reduceMotion()) {
    card.style.setProperty('--lux-tx', `${((px - 0.5) * 2 * TILT_MAX).toFixed(2)}deg`);
    card.style.setProperty('--lux-ty', `${((0.5 - py) * 2 * TILT_MAX).toFixed(2)}deg`);
  }
}

function onPointerMove(event) {
  if (event.pointerType === 'touch') return;
  pendingPointer = event;
  if (!pointerFrame) pointerFrame = requestAnimationFrame(applyPointer);
}

function onPointerOut(event) {
  const card = event.target instanceof Element ? event.target.closest(SPOTLIGHT_TARGETS) : null;
  if (card && !card.contains(event.relatedTarget)) clearCard(card);
}

function sync() {
  const page = findHome();
  if (page) decorateHero(page);
}

function boot() {
  sync();
  [50, 250, 750, 1500].forEach((delay) => setTimeout(sync, delay));

  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerout', onPointerOut, { passive: true });

  const root = document.getElementById('root');
  if (root && !rootObserver) {
    rootObserver = new MutationObserver(() => sync());
    rootObserver.observe(root, { childList: true, subtree: true });
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
else boot();
window.addEventListener('pageshow', sync);
window.addEventListener('hashchange', sync);
