import './noir-creativity-back-button.css';

const ROUTE = '#/creativity';
let mounted = null;
let observer = null;
let retry = null;

function active() {
  return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
}

function remove() {
  mounted?.remove();
  mounted = null;
}

function mount() {
  if (!active()) {
    remove();
    return;
  }
  if (mounted?.isConnected) return;

  const wrap = document.createElement('div');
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
  wrap.querySelector('button')?.addEventListener('click', () => {
    window.location.hash = '#/home';
  });
  document.body.appendChild(wrap);
  mounted = wrap;
}

function sync() {
  window.clearTimeout(retry);
  if (!active()) {
    remove();
    return;
  }
  retry = window.setTimeout(mount, 60);
  if (!observer) {
    observer = new MutationObserver(() => {
      if (active()) requestAnimationFrame(mount);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
}

window.addEventListener('hashchange', sync);
window.addEventListener('pageshow', sync);
document.addEventListener('DOMContentLoaded', sync, { once: true });
sync();
