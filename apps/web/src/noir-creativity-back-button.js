import './noir-creativity-back-button.css';

const ROUTE = '#/creativity';
const ID = 'wolvex-creativity-back-persistent';
let observer = null;
let retryTimer = null;

function active() {
  return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
}

function remove() {
  document.getElementById(ID)?.remove();
}

function mount() {
  if (!active()) {
    remove();
    return;
  }

  const page = document.querySelector('.cx-page');
  if (!page) {
    schedule();
    return;
  }

  const existing = page.querySelector(`#${ID}`);
  if (existing?.isConnected) return;

  document.getElementById(ID)?.remove();

  const wrap = document.createElement('div');
  wrap.id = ID;
  wrap.className = 'wolvex-creativity-back-wrap';
  wrap.setAttribute('aria-label', 'Creativity navigation');
  wrap.innerHTML = `
    <button type="button" class="wolvex-creativity-back" aria-label="Back to WOLVEX Home">
      <span class="wcb-orbit wcb-orbit-gold" aria-hidden="true"></span>
      <span class="wcb-orbit wcb-orbit-blue" aria-hidden="true"></span>
      <span class="wcb-icon" aria-hidden="true">←</span>
      <span class="wcb-copy">
        <strong>BACK TO WOLVEX</strong>
        <small>RETURN TO HOME</small>
      </span>
      <span class="wcb-arrow" aria-hidden="true">↗</span>
    </button>
  `;

  wrap.querySelector('button')?.addEventListener('click', (event) => {
    event.preventDefault();
    window.location.hash = '#/home';
  });

  page.appendChild(wrap);
}

function schedule() {
  window.clearTimeout(retryTimer);
  retryTimer = window.setTimeout(mount, 80);
}

function sync() {
  if (!active()) {
    remove();
    return;
  }

  mount();
  schedule();

  if (!observer) {
    observer = new MutationObserver(() => {
      if (active()) requestAnimationFrame(mount);
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }
}

window.addEventListener('hashchange', sync);
window.addEventListener('pageshow', sync);
window.addEventListener('load', sync);
document.addEventListener('DOMContentLoaded', sync, { once: true });
sync();
