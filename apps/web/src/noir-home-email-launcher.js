import './noir-home-email-launcher.css';
import './noir-creativity-back-button.js';

let mounted = null;
let observer = null;
let retryTimer = null;
let currentFilter = 'all';

const HOME_ROUTE = '#/home';
const HOME_FILTER_KEY = 'wolvex:home-active-filter';
const VALID_FILTERS = new Set(['all', 'images', 'videos', 'phrases']);

function canonicalizeHome() {
  if (location.hash === '' || location.hash === '#' || location.hash === '#/') {
    history.replaceState(null, '', `${location.pathname}${HOME_ROUTE}${location.search}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }
}

function activeRoute() {
  return location.hash === HOME_ROUTE;
}

function readFilter() {
  try {
    const stored = localStorage.getItem(HOME_FILTER_KEY);
    return VALID_FILTERS.has(stored) ? stored : 'all';
  } catch {
    return 'all';
  }
}

function shouldShow() {
  canonicalizeHome();
  return activeRoute() && currentFilter === 'all';
}

function unmount() {
  mounted?.remove();
  mounted = null;
}

function scheduleMount() {
  window.clearTimeout(retryTimer);
  if (!shouldShow()) {
    unmount();
    return;
  }
  retryTimer = window.setTimeout(() => mount(true), 120);
}

function mount(force = false) {
  if (!shouldShow()) {
    unmount();
    return;
  }

  if (!document.querySelector('.dashboard-kicker') && !document.querySelector('#root')) {
    scheduleMount();
    return;
  }

  if (mounted?.isConnected && !force) return;

  unmount();

  const launcher = document.createElement('aside');
  launcher.className = 'noir-home-shortcuts';
  launcher.setAttribute('aria-label', 'WOLVEX quick shortcuts');
  launcher.innerHTML = `
    <span class="nhel-line nhel-line-one" aria-hidden="true"></span>
    <span class="nhel-line nhel-line-two" aria-hidden="true"></span>

    <button class="nhel-card nhel-mail-card animate__animated animate__fadeIn" style="--nhel-delay:80ms" type="button" aria-label="Open WOLVEX Mail">
      <span class="nhel-card-glow" aria-hidden="true"></span>
      <span class="nhel-orbit nhel-orbit-gold" aria-hidden="true"></span>
      <span class="nhel-orbit nhel-orbit-blue" aria-hidden="true"></span>
      <span class="nhel-mini-label">WOLVEX / PRIVATE</span>
      <span class="nhel-mail-orb" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <rect x="4" y="6" width="16" height="12" rx="2"/>
          <path d="m5 8 7 5 7-5"/>
        </svg>
      </span>
      <span class="nhel-title">MAIL</span>
      <span class="nhel-subtitle">OPEN PRIVATE CHANNEL</span>
      <span class="nhel-arrow" aria-hidden="true">↗</span>
    </button>

    <button class="nhel-card nhel-professional-card animate__animated animate__fadeIn" style="--nhel-delay:180ms" type="button" aria-label="Open WOLVEX Professional Identity">
      <span class="nhel-card-glow" aria-hidden="true"></span>
      <span class="nhel-orbit nhel-orbit-gold" aria-hidden="true"></span>
      <span class="nhel-orbit nhel-orbit-blue" aria-hidden="true"></span>
      <span class="nhel-mini-label">WOLVEX / IDENTITY</span>
      <span class="nhel-professional-orb" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="8" r="3.1"/>
          <path d="M5.2 20a6.8 6.8 0 0 1 13.6 0"/>
          <path d="M17.2 5.8 19 4l1 1"/>
        </svg>
      </span>
      <span class="nhel-title">IDENTITY</span>
      <span class="nhel-subtitle">BUILD YOUR PROFESSIONAL SIGNAL</span>
      <span class="nhel-arrow" aria-hidden="true">↗</span>
    </button>

    <button class="nhel-card nhel-community-card animate__animated animate__fadeIn" style="--nhel-delay:280ms" type="button" aria-label="Open WOLVEX Community Hub">
      <span class="nhel-card-glow" aria-hidden="true"></span>
      <span class="nhel-orbit nhel-orbit-gold" aria-hidden="true"></span>
      <span class="nhel-orbit nhel-orbit-blue" aria-hidden="true"></span>
      <span class="nhel-mini-label">WOLVEX / SPACES</span>
      <span class="nhel-community-orb" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="8.5" cy="9" r="3"/>
          <circle cx="16.5" cy="10" r="2.5"/>
          <path d="M3.5 19a5 5 0 0 1 10 0"/>
          <path d="M13.5 15.5c.8-.5 1.6-.7 2.5-.7 2.5 0 4.5 1.8 4.5 4.2"/>
        </svg>
      </span>
      <span class="nhel-title">COMMUNITY</span>
      <span class="nhel-subtitle">ENTER YOUR SPACE</span>
      <span class="nhel-arrow" aria-hidden="true">↗</span>
    </button>

    <button class="nhel-card nhel-creativity-card animate__animated animate__fadeIn" style="--nhel-delay:380ms" type="button" aria-label="Open WOLVEX Creativity">
      <span class="nhel-card-glow" aria-hidden="true"></span>
      <span class="nhel-orbit nhel-orbit-gold" aria-hidden="true"></span>
      <span class="nhel-orbit nhel-orbit-blue" aria-hidden="true"></span>
      <span class="nhel-mini-label">WOLVEX / CREATIVE</span>
      <span class="nhel-creativity-orb" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">
          <path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/>
          <path d="m18.2 14.5.8 2.3 2.3.8-.8 2.3-.8-2.3-2.3-.8 2.3-.8.8-2.3Z"/>
        </svg>
      </span>
      <span class="nhel-title">CREATIVITY</span>
      <span class="nhel-subtitle">ENTER THE CREATIVE SPACE</span>
      <span class="nhel-arrow" aria-hidden="true">↗</span>
    </button>
  `;

  launcher.querySelector('.nhel-mail-card')?.addEventListener('click', () => { window.location.hash = '#/email'; });
  launcher.querySelector('.nhel-professional-card')?.addEventListener('click', () => { window.location.hash = '#/professional-profile'; });
  launcher.querySelector('.nhel-community-card')?.addEventListener('click', () => { window.location.hash = '#/community-hub'; });
  launcher.querySelector('.nhel-creativity-card')?.addEventListener('click', () => { window.location.hash = '#/creativity'; });

  document.body.appendChild(launcher);
  mounted = launcher;
}

function sync() {
  canonicalizeHome();
  currentFilter = readFilter();
  mount();
  if (!observer) {
    observer = new MutationObserver(() => {
      currentFilter = readFilter();
      requestAnimationFrame(() => mount());
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-home-filter'] });
  }
}

document.addEventListener('DOMContentLoaded', sync, { once: true });
window.addEventListener('hashchange', () => { currentFilter = readFilter(); if (activeRoute()) mount(true); else unmount(); });
window.addEventListener('pageshow', () => { currentFilter = readFilter(); mount(true); });
window.addEventListener('wolvex:home-filter', (event) => {
  const filter = event.detail?.filter;
  currentFilter = VALID_FILTERS.has(filter) ? filter : readFilter();
  if (currentFilter !== 'all') unmount();
  else mount(true);
});
sync();
