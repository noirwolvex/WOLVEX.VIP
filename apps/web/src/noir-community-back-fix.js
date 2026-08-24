const ROUTE = '#/community-hub';

function bind() {
  const root = document.querySelector('#noir-community-hub');
  if (!root || root.dataset.backFixBound === 'true') return;
  root.dataset.backFixBound = 'true';
  const button = root.querySelector('[data-back]');
  if (!button) return;
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    window.location.hash = '#/home';
  }, true);
}

const observer = new MutationObserver(bind);
observer.observe(document.body, { childList: true, subtree: true });
window.addEventListener('hashchange', () => requestAnimationFrame(bind));
document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(bind), { once: true });
requestAnimationFrame(bind);
