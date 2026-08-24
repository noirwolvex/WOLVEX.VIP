import './noir-community.css';

const ARROW = `<svg class="noir-community-card-arrow" viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false"><path d="M3.2 10h12.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="m10.6 4.9 5.1 5.1-5.1 5.1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const ICON_JOIN = `<svg class="noir-community-icon nc-icon-join" viewBox="0 0 44 44" fill="none" aria-hidden="true" focusable="false"><circle class="nc-i-core" cx="22" cy="15" r="5.1" stroke-width="1.45"/><path class="nc-i-core" d="M11.9 33.6C13.2 28.4 16.8 25.8 22 25.8s8.8 2.6 10.1 7.8" stroke-width="1.45" stroke-linecap="round"/><circle class="nc-i-badge-bg" cx="35.2" cy="35.2" r="7.1"/><circle class="nc-i-badge-ring" cx="35.2" cy="35.2" r="6.3" stroke-width="1.15"/><path class="nc-i-badge-mark" d="M35.2 31.7v7M31.7 35.2h7" stroke-width="1.55" stroke-linecap="round"/></svg>`;
const ICON_CREATE = `<svg class="noir-community-icon nc-icon-create" viewBox="0 0 44 44" fill="none" aria-hidden="true" focusable="false"><path class="nc-i-hex" d="M22 6 35.9 14v16L22 38 8.1 30V14z" stroke-width="1.2" stroke-linejoin="round"/><path class="nc-i-spark" d="M22 10.6v2.6M22 30.8v2.6M11.6 22h2.6M29.8 22h2.6" stroke-width="1.25" stroke-linecap="round"/><path class="nc-i-plus" d="M22 16v12M16 22h12" stroke-width="1.7" stroke-linecap="round"/></svg>`;
const ICON_WORLD = `<svg class="noir-community-icon nc-icon-world" viewBox="0 0 44 44" fill="none" aria-hidden="true" focusable="false"><circle class="nc-i-orbit-ring" cx="22" cy="22" r="19.6" stroke-width="1" stroke-dasharray="1.6 5.4" stroke-linecap="round"/><circle class="nc-i-sat" cx="22" cy="2.4" r="2.1"/><circle class="nc-i-globe" cx="22" cy="22" r="13.6" stroke-width="1.3"/><ellipse class="nc-i-mer nc-i-mer-a" cx="22" cy="22" rx="5.6" ry="13.6" stroke-width="1.05"/><ellipse class="nc-i-mer nc-i-mer-b" cx="22" cy="22" rx="11" ry="13.6" stroke-width="1.05"/><path class="nc-i-lat" d="M8.4 22h27.2M9.6 16.4h24.8M9.6 27.6h24.8" stroke-width="1.05" stroke-linecap="round"/></svg>`;

const CARDS = [
  { key: 'join', index: '01', eyebrow: 'EXPLORE', title: 'Join a community', text: 'Find the open communities, pick the room that sounds like you, and walk in with your WOLVEX identity.', action: 'Browse communities', icon: ICON_JOIN },
  { key: 'create', index: '02', eyebrow: 'BUILD', title: 'Create a community', text: 'Build your own space from nothing: its name, its identity, its rules, and who holds the key.', action: 'Start building', icon: ICON_CREATE },
  { key: 'world', index: '03', eyebrow: 'GLOBAL', title: 'The World', text: 'One room where every WOLVEX member on earth turns up at the same moment.', action: 'Enter the world', icon: ICON_WORLD },
];

function cardMarkup(card) {
  return `<button type="button" class="noir-community-card" data-noir-community-card="${card.key}"><span class="noir-community-card-halo" aria-hidden="true"></span><span class="noir-community-card-sheen" aria-hidden="true"></span><span class="noir-community-card-top"><span class="noir-community-card-index">${card.index}</span><span class="noir-community-card-eyebrow">${card.eyebrow}</span></span><span class="noir-community-medallion" aria-hidden="true"><span class="noir-community-medallion-ring"></span><span class="noir-community-medallion-arc"></span>${card.icon}</span><span class="noir-community-card-body"><span class="noir-community-card-title">${card.title}</span><span class="noir-community-card-text">${card.text}</span></span><span class="noir-community-card-action"><span>${card.action}</span>${ARROW}</span><span class="noir-community-card-rule" aria-hidden="true"></span></button>`;
}

export function renderCommunity(host, options = {}) {
  if (!host) return;
  host.dataset.noirCommunity = 'true';
  host.innerHTML = '<div class="noir-community"><div class="noir-community-head"><p class="noir-community-kicker">NOIR / COMMUNITY</p><h2 class="noir-community-title">Three ways <em>in.</em></h2><p class="noir-community-lead">Join a community that already exists, build one of your own, or step into a single room that holds everyone.</p></div>' + `<div class="noir-community-grid">${CARDS.map(cardMarkup).join('')}</div>` + '<div class="noir-community-foot"><span>NOIR</span><span class="noir-community-foot-line"></span><span>WOLVEX · COMMUNITY</span></div></div>';

  for (const button of host.querySelectorAll('[data-noir-community-card]')) {
    button.addEventListener('click', () => {
      const action = button.dataset.noirCommunityCard;
      if (action === 'join') { location.hash = '#/community-hub'; return; }
      if (action === 'world') { options.onEnterWorld?.(); return; }
      document.dispatchEvent(new CustomEvent('noir:community', { detail: { action } }));
    });
  }
}

export function clearCommunity(host) {
  if (!host) return;
  delete host.dataset.noirCommunity;
}
