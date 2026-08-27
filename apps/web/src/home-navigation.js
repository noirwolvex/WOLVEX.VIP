const HOME_FILTERS = [
  ['all', '01', 'ALL', '◈', 'Everything'],
  ['images', '02', 'VISUALS', '▧', 'Visual posts'],
  ['videos', '03', 'MOTION', '▶', 'Short-form video'],
  ['phrases', '04', 'POST', 'Aa', 'Text & ideas'],
];
const LONG_VIDEO_ITEM = ['long-video', '05', 'LONG VIDEO', '▣', 'Long-form video'];
const FILTER_STORAGE_KEY = 'wolvex:home-active-filter';
const VALID_FILTERS = new Set(HOME_FILTERS.map(([key]) => key));
let mounted = null, nav = null, selectedFilter = 'all', applying = false, rootObserver = null, syncQueued = false, initializedFromStorage = false, lastCardCount = -1;
function isHome(page) { return page?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED'; }
function readStoredFilter() { try { const stored = window.localStorage.getItem(FILTER_STORAGE_KEY); return VALID_FILTERS.has(stored) ? stored : 'all'; } catch { return 'all'; } }
function storeFilter(filter) { if (!VALID_FILTERS.has(filter)) return; try { window.localStorage.setItem(FILTER_STORAGE_KEY, filter); } catch {} }
function getCardCount(page) { return page?.querySelectorAll('.feed-list article.post-card').length || 0; }
function classify(card) { if (card.querySelector('video.post-media, video')) return 'videos'; if (card.querySelector('img.post-media')) return 'images'; return 'phrases'; }
function setActiveButton(filter) { nav?.querySelectorAll('[data-home-filter]').forEach((button) => { const active = button.dataset.homeFilter === filter; button.classList.toggle('active', active); button.setAttribute('aria-selected', String(active)); }); }
function removeAllHomeNavigations() { document.querySelectorAll('.home-page-nav').forEach((element) => element.remove()); nav = null; }
function applyVisibleFilter(page, filter) { const feed = page?.querySelector('.feed-list'); if (!feed || applying) return; applying = true; page.dataset.homeFilter = filter; const cards = [...feed.querySelectorAll('article.post-card')]; cards.forEach((card) => { const type = classify(card); card.dataset.homeCardType = type; card.hidden = filter !== 'all' && type !== filter; }); setActiveButton(filter); applying = false; }
function dispatchFilter(page, filter) { window.dispatchEvent(new CustomEvent('wolvex:home-filter', { detail: { page, filter } })); }
function applyFilter(page, filter, { persist = true } = {}) { const previousFilter = selectedFilter; const nextFilter = VALID_FILTERS.has(filter) ? filter : 'all'; selectedFilter = nextFilter; if (persist) storeFilter(nextFilter); applyVisibleFilter(page, nextFilter); dispatchFilter(page, nextFilter); if (previousFilter === 'all' && nextFilter === 'videos') { window.scrollTo({ top: 0, behavior: 'smooth' }); } requestAnimationFrame(() => applyVisibleFilter(page, nextFilter)); }
function mount(page) {
  if (!page) return;
  if (mounted === page && nav?.isConnected) { applyVisibleFilter(page, selectedFilter); return; }
  mounted = page; removeAllHomeNavigations(); nav = document.createElement('nav'); nav.className = 'home-page-nav'; nav.setAttribute('aria-label', 'Home feed filters'); nav.setAttribute('role', 'tablist');
  const regular = HOME_FILTERS.map(([key, index, label, icon, description]) => `<button type="button" role="tab" data-home-filter="${key}" aria-selected="${key === selectedFilter}" title="${description}"><span class="home-nav-index">${index}</span><span class="home-nav-icon" aria-hidden="true">${icon}</span><span class="home-nav-copy"><span class="home-nav-label">${label}</span><span class="home-nav-description">${description}</span></span><span class="home-nav-glow" aria-hidden="true"></span></button>`).join('');
  const [key, index, label, icon, description] = LONG_VIDEO_ITEM;
  const longVideo = `<button type="button" role="tab" data-home-long-video="${key}" title="${description}"><span class="home-nav-index">${index}</span><span class="home-nav-icon" aria-hidden="true">${icon}</span><span class="home-nav-copy"><span class="home-nav-label">${label}</span><span class="home-nav-description">${description}</span></span><span class="home-nav-glow" aria-hidden="true"></span></button>`;
  nav.innerHTML = regular + longVideo;
  nav.querySelectorAll('[data-home-filter]').forEach((button) => button.addEventListener('click', () => applyFilter(page, button.dataset.homeFilter, { persist: true })));
  nav.querySelector('[data-home-long-video]')?.addEventListener('click', () => { window.location.hash = '#/long-video'; });
  const headingBlock = page.querySelector('.home-heading-identity'); const heading = headingBlock || page.querySelector('.dashboard-heading'); if (heading) heading.insertAdjacentElement('afterend', nav); else page.prepend(nav); applyFilter(page, selectedFilter, { persist: false }); lastCardCount = getCardCount(page);
}
function findHome() { return [...document.querySelectorAll('.dashboard-center')].find(isHome) || null; }
function sync() { syncQueued = false; const page = findHome(); if (!page) { removeAllHomeNavigations(); mounted = null; lastCardCount = -1; return; } mount(page); const cardCount = getCardCount(page); if (cardCount !== lastCardCount) { lastCardCount = cardCount; if (cardCount > 0) requestAnimationFrame(() => { if (mounted === page) applyVisibleFilter(page, selectedFilter); }); } }
/* rAF is paused while the document is hidden, so a page that loads in a
   background tab would set `syncQueued` and never clear it — the rail then
   stays missing even after the tab is looked at, because every later
   queueSync() sees a frame already pending. Timers still run when hidden. */
function queueSync() { if (syncQueued) return; syncQueued = true; const frame = requestAnimationFrame(sync); setTimeout(() => { if (syncQueued) { cancelAnimationFrame(frame); sync(); } }, 300); }
function maybeQueueFromMutations() { const page = findHome(); const navMissing = page && (!nav || !nav.isConnected); const pageChanged = page !== mounted; const cardCount = getCardCount(page); const cardsChanged = !!page && cardCount !== lastCardCount; if (navMissing || pageChanged || cardsChanged) queueSync(); if (!page && document.querySelector('.home-page-nav')) queueSync(); }
window.addEventListener('wolvex:home-filter', (event) => { const page = event.detail?.page; if (!page || !isHome(page)) return; const filter = VALID_FILTERS.has(event.detail?.filter) ? event.detail.filter : 'all'; selectedFilter = filter; storeFilter(filter); if (page !== mounted || !nav?.isConnected) mount(page); applyVisibleFilter(page, filter); lastCardCount = getCardCount(page); });
function restoreAndSync() { selectedFilter = readStoredFilter(); queueSync(); }
function boot() { if (!initializedFromStorage) { selectedFilter = readStoredFilter(); initializedFromStorage = true; } queueSync(); setTimeout(queueSync, 50); setTimeout(queueSync, 250); setTimeout(queueSync, 750); setTimeout(queueSync, 1500); const root = document.getElementById('root'); if (root && !rootObserver) { rootObserver = new MutationObserver(maybeQueueFromMutations); rootObserver.observe(root, { childList: true, subtree: true }); } }
document.addEventListener('DOMContentLoaded', boot, { once: true }); window.addEventListener('load', restoreAndSync, { once: true }); window.addEventListener('pageshow', restoreAndSync); window.addEventListener('hashchange', restoreAndSync); window.addEventListener('popstate', restoreAndSync); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') restoreAndSync(); });
