const ROUTE = '#/professional-profile';

function active() {
  return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
}

function bind() {
  if (!active()) return;

  const roots = [
    document.querySelector('#wolvex-professional-profile-fallback'),
    document.querySelector('#wolvex-pro-emergency'),
  ].filter(Boolean);

  roots.forEach(root => {
    root.querySelectorAll('[data-home]').forEach(button => {
      if (button.dataset.canonicalHomeBound === 'true') return;
      button.dataset.canonicalHomeBound = 'true';
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopImmediatePropagation();
        window.location.hash = '#/home';
      }, true);
    });
  });
}

function sync() {
  if (!active()) return;
  requestAnimationFrame(bind);
}

const observer = new MutationObserver(sync);
observer.observe(document.body, { childList: true, subtree: true });
window.addEventListener('hashchange', sync);
document.addEventListener('DOMContentLoaded', sync, { once: true });
sync();
