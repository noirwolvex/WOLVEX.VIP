const ROUTE = '#/professional-profile';
const STYLE_ID = 'wolvex-professional-profile-luxe';
const STYLE_HREF = '/noir-professional-profile-luxe.css';
let rootWasHidden = false;
let previousRootDisplay = '';
let previousHtmlOverflow = '';
let previousBodyOverflow = '';

const active = () => location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);

function syncLuxeStyle(enabled) {
  const existing = document.getElementById(STYLE_ID);
  if (enabled) {
    if (existing) return;
    const link = document.createElement('link');
    link.id = STYLE_ID;
    link.rel = 'stylesheet';
    link.href = STYLE_HREF;
    document.head.appendChild(link);
    return;
  }
  existing?.remove();
}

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
  syncLuxeStyle(true);
  rootWasHidden = true;
}

function restore() {
  if (!rootWasHidden) {
    syncLuxeStyle(false);
    return;
  }
  const root = document.getElementById('root');

  if (root) {
    if (previousRootDisplay) root.style.display = previousRootDisplay;
    else root.style.removeProperty('display');
  }

  document.documentElement.style.overflow = previousHtmlOverflow;
  document.body.style.overflow = previousBodyOverflow;
  delete document.body.dataset.wolvexProfessionalProfileActive;
  syncLuxeStyle(false);
  rootWasHidden = false;
}

function sync() {
  if (active()) {
    syncLuxeStyle(true);
    isolate();
  } else {
    restore();
  }
}

window.addEventListener('hashchange', sync);
window.addEventListener('pageshow', sync);
document.addEventListener('DOMContentLoaded', sync, { once: true });
sync();
