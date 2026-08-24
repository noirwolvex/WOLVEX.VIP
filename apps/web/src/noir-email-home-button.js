const ROUTE = '#/email';

function active() {
  return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
}

function mount() {
  const page = document.getElementById('wolvex-email-page');
  if (!page || !active() || page.querySelector('[data-email-home]')) return;

  const compose = page.querySelector('[data-compose]');
  if (!compose) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'wem-home-button';
  button.dataset.emailHome = 'true';
  button.innerHTML = '<span class="wem-home-arrow">←</span><span><strong>BACK TO WOLVEX</strong><small>HOME</small></span>';
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    window.location.hash = '#/home';
  }, true);

  compose.insertAdjacentElement('afterend', button);
}

function sync() {
  if (!active()) return;
  requestAnimationFrame(mount);
}

function boot() {
  sync();
  const observer = new MutationObserver(sync);
  observer.observe(document.body, { childList: true, subtree: true });
}

document.addEventListener('DOMContentLoaded', boot, { once: true });
window.addEventListener('hashchange', sync);
sync();
