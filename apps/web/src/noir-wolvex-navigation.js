import { renderCommunity, clearCommunity } from './noir-community.js';
import { renderMap, clearMap } from './noir-map.js';
import './noir-nav-professional.css';

const routes = [
    { key: 'creative', icon: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m18.5 15 .7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7.7-2.1Z"/>' },
    { key: 'map', icon: '<path d="m9 18-6 2.5V6l6-2.5L15 6l6-2.5V18L15 20.5 9 18Z"/><path d="M9 3.5V18M15 6v14.5"/><circle cx="12" cy="10" r="2"/>' },
    { key: 'community', icon: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M14.5 14.5c.7-.3 1.5-.5 2.2-.5 2.6 0 4.8 2.1 4.8 4.8"/>' },
    { key: 'global', icon: '<circle cx="12" cy="12" r="8.5"/><path d="M3.8 12h16.4M12 3.5c2.2 2.3 3.3 5.2 3.3 8.5s-1.1 6.2-3.3 8.5c-2.2-3.3-3.3-6.2-3.3-8.5s1.1-6.2 3.3-8.5Z"/>' },
];

let mountedPage = null;
let navHost = null;
let placeholder = null;
let observer = null;

function getChat(page) {
    return page.querySelector('.noir-global-chat');
}

function getFeatureSection(page, key) {
    return page.querySelector(`#noir-feature-section-${key}`);
}

function scrollToSection(element) {
    if (!element) return;
    requestAnimationFrame(() => element.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

function setRoute(page, key, { scroll = true } = {}) {
    const chat = getChat(page);
    const buttons = navHost ? navHost.querySelectorAll('[data-noir-route]') : [];
    buttons.forEach((button) => button.classList.toggle('active', button.dataset.noirRoute === key));

    if (key === 'global') {
        if (placeholder) placeholder.remove();
        placeholder = null;
        if (chat) chat.style.display = '';
        page.classList.remove('noir-route-mode');
        if (scroll) scrollToSection(chat);
        return;
    }

    if (chat) chat.style.display = 'none';
    page.classList.add('noir-route-mode');

    if (key === 'creative') {
        const section = getFeatureSection(page, 'creative');
        if (section) {
            if (placeholder) placeholder.remove();
            placeholder = null;
            if (scroll) scrollToSection(section);
            return;
        }
        window.location.hash = '#/creativity';
        return;
    }

    if (!placeholder) {
        placeholder = document.createElement('section');
        placeholder.className = 'noir-wolvex-route-placeholder';
        page.appendChild(placeholder);
    }

    if (key === 'community') {
        clearMap(placeholder);
        renderCommunity(placeholder, { onEnterWorld: () => setRoute(page, 'global') });
        if (scroll) scrollToSection(placeholder);
        return;
    }

    if (key === 'map') {
        clearCommunity(placeholder);
        renderMap(placeholder);
        if (scroll) scrollToSection(placeholder);
        return;
    }

    clearCommunity(placeholder);
    clearMap(placeholder);
    placeholder.replaceChildren();
    const title = document.createElement('strong');
    title.textContent = key.toUpperCase();
    const subtitle = document.createElement('span');
    subtitle.textContent = 'Content space reserved for the next phase.';
    placeholder.append(title, subtitle);
    if (scroll) scrollToSection(placeholder);
}

function mount(page) {
    if (page === mountedPage && navHost) return;
    mountedPage = page;
    if (navHost) navHost.remove();
    if (placeholder) placeholder.remove();
    placeholder = null;

    navHost = document.createElement('nav');
    navHost.className = 'noir-wolvex-nav';
    navHost.setAttribute('aria-label', 'NOIR WOLVEX sections');

    routes.forEach((route, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'noir-nav-card animate__animated animate__fadeIn';
        button.style.setProperty('--animate-delay', `${80 + index * 100}ms`);
        button.dataset.noirRoute = route.key;
        button.setAttribute('aria-label', route.key);
        button.title = route.key === 'global' ? 'GLOBAL CHAT' : route.key.toUpperCase();
        button.innerHTML = `<span class="noir-nav-card-glow" aria-hidden="true"></span><svg class="noir-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${route.icon}</svg>`;
        button.addEventListener('click', () => setRoute(page, route.key, { scroll: true }));
        navHost.appendChild(button);
    });

    const lead = page.querySelector('.noir-wolvex-lead');
    const chat = getChat(page);
    if (lead) lead.insertAdjacentElement('afterend', navHost);
    else if (chat) chat.insertAdjacentElement('beforebegin', navHost);
    else page.appendChild(navHost);

    setRoute(page, 'global', { scroll: false });
}

function sync() {
    const page = document.querySelector('.noir-wolvex-page');
    if (!page) {
        mountedPage = null;
        if (navHost) navHost.remove();
        navHost = null;
        if (placeholder) placeholder.remove();
        placeholder = null;
        return;
    }
    mount(page);
}

observer = new MutationObserver(() => sync());
observer.observe(document.body, { childList: true, subtree: true });
sync();