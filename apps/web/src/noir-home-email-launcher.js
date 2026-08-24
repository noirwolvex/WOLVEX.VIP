import './noir-home-email-launcher.css';

const SELECTOR = '.dashboard-center';
let mounted = null;
let observer = null;

function isHome(page) {
  return !!page?.querySelector('.dashboard-kicker')?.textContent?.includes('HOME / PERSONAL FEED');
}

function activeRoute() {
  return location.hash === '#/' || location.hash === '';
}

function mount() {
  const page = [...document.querySelectorAll(SELECTOR)].find(isHome);
  if (!page || !activeRoute()) {
    mounted?.remove();
    mounted = null;
    return;
  }
  if (mounted?.isConnected && page.contains(mounted)) return;

  mounted?.remove();
  const launcher = document.createElement('aside');
  launcher.className = 'noir-home-email-launcher';
  launcher.setAttribute('aria-label', 'WOLVEX Mail shortcut');
  launcher.innerHTML = `
    <span class="nhel-orbit nhel-orbit-gold" aria-hidden="true"></span>
    <span class="nhel-orbit nhel-orbit-blue" aria-hidden="true"></span>
    <span class="nhel-line nhel-line-one" aria-hidden="true"></span>
    <span class="nhel-line nhel-line-two" aria-hidden="true"></span>
    <button class="nhel-card" type="button" aria-label="Open WOLVEX Mail">
      <span class="nhel-card-glow" aria-hidden="true"></span>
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
  `;
  launcher.querySelector('button')?.addEventListener('click', () => {
    window.location.hash = '#/email';
  });
  page.appendChild(launcher);
  mounted = launcher;
}

function sync() {
  mount();
  if (!observer) {
    observer = new MutationObserver(() => requestAnimationFrame(mount));
    observer.observe(document.body, { childList: true, subtree: true });
  }
}

document.addEventListener('DOMContentLoaded', sync, { once: true });
window.addEventListener('hashchange', () => requestAnimationFrame(mount));
window.addEventListener('pageshow', () => requestAnimationFrame(mount));
sync();
