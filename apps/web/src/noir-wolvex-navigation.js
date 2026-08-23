import { renderCommunity, clearCommunity } from './noir-community.js';

const routes = [
  { key: 'global', index: '01', label: 'GLOBAL CHAT' },
  { key: 'map', index: '02', label: 'MAP' },
  { key: 'community', index: '03', label: 'COMMUNITY' },
  { key: 'creativity', index: '04', label: 'CREATIVITY' },
];

let mountedPage = null;
let navHost = null;
let placeholder = null;
let observer = null;

function getChat(page) {
  return page.querySelector('.noir-global-chat');
}

function setRoute(page, key) {
  const chat = getChat(page);
  const buttons = navHost?.querySelectorAll('[data-noir-route]') || [];
  buttons.forEach((button) => button.classList.toggle('active', button.dataset.noirRoute === key));

  if (key === 'creativity') {
    window.location.hash = '#/creativity';
    return;
  }

  if (key === 'global') {
    if (placeholder) placeholder.remove();
    placeholder = null;
    if (chat) chat.style.display = '';
    page.classList.remove('noir-route-mode');
    return;
  }

  if (chat) chat.style.display = 'none';
  page.classList.add('noir-route-mode');
  if (!placeholder) {
    placeholder = document.createElement('section');
    placeholder.className = 'noir-wolvex-route-placeholder';
    page.appendChild(placeholder);
  }

  if (key === 'community') {
    renderCommunity(placeholder, { onEnterWorld: () => setRoute(page, 'global') });
    return;
  }

  clearCommunity(placeholder);
  placeholder.replaceChildren();
  const title = document.createElement('strong');
  title.textContent = 'MAP';
  const subtitle = document.createElement('span');
  subtitle.textContent = 'Content space reserved for the next phase.';
  placeholder.append(title, subtitle);
}

function mount(page) {
  if (page === mountedPage && navHost) return;
  mountedPage = page;
  navHost?.remove();
  placeholder?.remove();
  placeholder = null;

  navHost = document.createElement('nav');
  navHost.className = 'noir-wolvex-nav';
  navHost.setAttribute('aria-label', 'NOIR WOLVEX sections');

  for (const route of routes) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.noirRoute = route.key;
    button.innerHTML = `<span class="nav-index">${route.index}</span>${route.label}`;
    button.addEventListener('click', () => setRoute(page, route.key));
    navHost.appendChild(button);
  }

  const lead = page.querySelector('.noir-wolvex-lead');
  const chat = getChat(page);
  if (lead) lead.insertAdjacentElement('afterend', navHost);
  else if (chat) chat.insertAdjacentElement('beforebegin', navHost);
  else page.appendChild(navHost);

  setRoute(page, 'global');
}

function sync() {
  const page = document.querySelector('.noir-wolvex-page');
  if (!page) {
    mountedPage = null;
    navHost?.remove();
    navHost = null;
    placeholder?.remove();
    placeholder = null;
    return;
  }
  mount(page);
}

observer = new MutationObserver(() => sync());
observer.observe(document.body, { childList: true, subtree: true });
sync();
