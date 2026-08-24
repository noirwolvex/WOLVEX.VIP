import './noir-creativity-back-button.css';

const ROUTE = '#/creativity';
let mounted = null;
let observer = null;

function active() {
  return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
}

function mount() {
  if (!active()) {
    mounted?.remove();
    mounted = null;
    return;
  }
  if (mounted?.isConnected) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'wolvex-creativity-home';
  button.setAttribute('aria-label', 'Back to WOLVEX Home');
  button.innerHTML = '<span class="wchb-arrow">←</span><span><strong>BACK TO WOLVEX</strong><small>HOME</small></span>';
  button.addEventListener('click', () => {
    window.location.hash = '#/home';
  });

  document.body.appendChild(button);
  mounted = button;
}

function sync() {
  mount();
  if (!observer) {
    observer = new MutationObserver(() => requestAnimationFrame(mount));
    observer.observe(document.body, { childList: true, subtree: true });
  }
}

window.addEventListener('hashchange', () => requestAnimationFrame(mount));
document.addEventListener('DOMContentLoaded', sync, { once: true });
sync();
