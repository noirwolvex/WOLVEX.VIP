const ROUTE = '#/professional-profile';

function active() {
  return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
}

function hideEmergencyRenderer() {
  const emergency = document.querySelector('#wolvex-pro-emergency');
  if (!emergency) return;
  emergency.style.display = 'none';
  emergency.setAttribute('aria-hidden', 'true');
}

function bind() {
  if (!active()) return;

  // The inline emergency renderer is only a safety layer. The real
  // professional-profile renderer + extensions should be the visible page.
  hideEmergencyRenderer();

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
