const ROUTE = '#/professional-profile';
let rootWasHidden = false;
let previousRootDisplay = '';
let previousHtmlOverflow = '';
let previousBodyOverflow = '';

const active = () => location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);

function isolate() {
  if (!active() || rootWasHidden) return;
  const root = document.getElementById('root');
  if (!root) return;

  previousRootDisplay = root.style.display;
  previousHtmlOverflow = document.documentElement.style.overflow;
  previousBodyOverflow = document.body.style.overflow;

  root.style.setProperty('display', 'none', 'important');
  document.documentElement.style.overflow = 'hidden';
  document.body.style.overflow = 'hidden';
  document.body.dataset.wolvexProfessionalProfileActive = 'true';
  rootWasHidden = true;
}

function restore() {
  if (!rootWasHidden) return;
  const root = document.getElementById('root');

  if (root) {
    if (previousRootDisplay) root.style.display = previousRootDisplay;
    else root.style.removeProperty('display');
  }

  document.documentElement.style.overflow = previousHtmlOverflow;
  document.body.style.overflow = previousBodyOverflow;
  delete document.body.dataset.wolvexProfessionalProfileActive;
  rootWasHidden = false;
}

function sync() {
  if (active()) {
    isolate();
  } else {
    restore();
  }
}

window.addEventListener('hashchange', sync);
window.addEventListener('pageshow', sync);
document.addEventListener('DOMContentLoaded', sync, { once: true });
sync();
