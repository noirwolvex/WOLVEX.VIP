const FILTER_KEY = 'wolvex:home-active-filter';
const VIDEO_KEY = 'wolvex:home-active-video-index';
const VALID_FILTERS = new Set(['all', 'images', 'videos', 'phrases', 'saved']);

let filter = 'all';
let page = null;
let videos = [];
let active = null;
let observer = null;
let sound = false;
let internalPause = false;
let hidden = false;

const isHome = (p) => p?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED';
const getPage = () => [...document.querySelectorAll('.dashboard-center')].find(isHome) || null;
const getVideos = (p) => [...(p?.querySelectorAll('.feed-list video.post-media') || [])];

function storedFilter(p) {
  if (VALID_FILTERS.has(p?.dataset?.homeFilter)) return p.dataset.homeFilter;
  try {
    const value = localStorage.getItem(FILTER_KEY);
    return VALID_FILTERS.has(value) ? value : 'all';
  } catch { return 'all'; }
}

function storedIndex() {
  try {
    const value = Number(sessionStorage.getItem(VIDEO_KEY));
    return Number.isInteger(value) && value >= 0 ? value : 0;
  } catch { return 0; }
}

function saveIndex() {
  if (!active) return;
  const index = videos.indexOf(active);
  if (index < 0) return;
  try { sessionStorage.setItem(VIDEO_KEY, String(index)); } catch {}
}

function pause(video) {
  try { video?.pause(); } catch {}
}

function stopEveryVideo() {
  internalPause = true;
  document.querySelectorAll('video').forEach((video) => {
    pause(video);
    video.muted = true;
    video.defaultMuted = true;
    video.autoplay = false;
    video.removeAttribute('autoplay');
    video.setAttribute('muted', '');
  });
  internalPause = false;
}

function pauseOthers(except = null) {
  internalPause = true;
  videos.forEach((video) => video !== except && pause(video));
  internalPause = false;
}

function syncButton(video) {
  const button = video?.closest('article.post-card')?.querySelector('[data-home-sound]');
  if (!button) return;
  const enabled = sound && video === active;
  button.textContent = enabled ? '🔊' : '🔇';
  button.setAttribute('aria-label', enabled ? 'Mute active video' : 'Enable sound');
  button.setAttribute('aria-pressed', String(enabled));
}

function syncButtons() {
  videos.forEach(syncButton);
}

function applyState(muteAll = false) {
  videos.forEach((video) => {
    const isActive = video === active;
    video.controls = true;
    video.playsInline = true;
    video.loop = true;
    video.autoplay = false;
    video.removeAttribute('autoplay');

    const muted = muteAll || !sound || !isActive;
    video.muted = muted;
    video.defaultMuted = muted;
    muted ? video.setAttribute('muted', '') : video.removeAttribute('muted');
  });

  if (active && !muteAll) {
    active.autoplay = true;
    active.setAttribute('autoplay', '');
  }
  syncButtons();
}

function playActive() {
  if (!active || document.visibilityState !== 'visible') return;
  applyState(true);
  try { active.play()?.catch?.(() => {}); } catch {}
}

function setActive(video, autoplay = true) {
  if (!video || !videos.includes(video)) return;
  if (active !== video) {
    pauseOthers(video);
    active = video;
    saveIndex();
    videos.forEach((item) => item.closest('article.post-card')?.toggleAttribute('data-home-active', item === active));
  }
  applyState(true);
  if (autoplay) requestAnimationFrame(playActive);
}

function centeredVideo() {
  const feed = page?.querySelector('.feed-list');
  if (!feed) return null;
  const frame = feed.getBoundingClientRect();
  const center = frame.top + frame.height / 2;
  let best = null;
  let distance = Infinity;

  videos.forEach((video) => {
    const card = video.closest('article.post-card');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    if (rect.bottom <= frame.top || rect.top >= frame.bottom) return;
    const d = Math.abs(rect.top + rect.height / 2 - center);
    if (d < distance) { distance = d; best = video; }
  });
  return best;
}

function addSoundButton(card, video) {
  if (!card || card.querySelector('[data-home-sound]')) return;
  const row = card.querySelector('.explore-interaction-row');
  if (!row) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'explore-interaction-button home-video-sound-button';
  button.dataset.homeSound = 'true';
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (video !== active) setActive(video, true);
    sound = !sound;
    applyState();
    if (sound) {
      try { active?.play()?.catch?.(() => {}); } catch {}
    }
  });
  row.prepend(button);
  syncButton(video);
}

function bindVideo(video) {
  if (video.dataset.homePlaybackBound === 'true') return;
  video.dataset.homePlaybackBound = 'true';
  video.addEventListener('pause', () => {
    if (!internalPause && !hidden && video === active) video.dataset.homeUserPaused = 'true';
  });
  video.addEventListener('play', () => {
    if (video === active) delete video.dataset.homeUserPaused;
    else setActive(video, false);
  });
}

function setupObserver() {
  observer?.disconnect();
  const feed = page?.querySelector('.feed-list');
  if (!feed) return;

  observer = new IntersectionObserver(() => {
    if (filter !== 'videos' || document.visibilityState !== 'visible') return;
    const next = centeredVideo();
    if (next && next !== active) setActive(next, true);
  }, { root: feed, threshold: [0.65, 0.9] });

  videos.forEach((video) => observer.observe(video));
}

function setupScroll() {
  const feed = page?.querySelector('.feed-list');
  if (!feed || feed.dataset.homeVideoScroll === 'true') return;
  feed.dataset.homeVideoScroll = 'true';
  feed.addEventListener('scroll', () => {
    if (filter !== 'videos' || document.visibilityState !== 'visible') return;
    const next = centeredVideo();
    if (next && next !== active) setActive(next, true);
  }, { passive: true });
}

function mount(p) {
  page = p;
  videos = getVideos(page);
  if (!videos.length) return;

  const index = storedIndex();
  videos.forEach((video) => {
    video.controls = true;
    video.playsInline = true;
    video.loop = true;
    video.preload = 'auto';
    video.autoplay = false;
    video.removeAttribute('autoplay');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    addSoundButton(video.closest('article.post-card'), video);
    bindVideo(video);
  });

  setupScroll();
  setupObserver();
  setActive(videos[index] || centeredVideo() || videos[0], true);
}

function cleanup() {
  observer?.disconnect();
  observer = null;
  stopEveryVideo();
  active = null;
  videos = [];
  page = null;
}

function onFilter(event) {
  const p = event.detail?.page;
  if (!p || !isHome(p)) return;
  filter = VALID_FILTERS.has(event.detail?.filter) ? event.detail.filter : 'all';
  try { localStorage.setItem(FILTER_KEY, filter); } catch {}
  filter === 'videos' ? mount(p) : cleanup();
}

function restoreAfterReturn() {
  const p = getPage();
  if (!p || storedFilter(p) !== 'videos') return;
  filter = 'videos';
  page = p;
  stopEveryVideo();
  videos = getVideos(page);
  if (!videos.length) return;

  videos.forEach((video) => {
    video.controls = true;
    video.playsInline = true;
    video.loop = true;
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute('muted', '');
    addSoundButton(video.closest('article.post-card'), video);
    bindVideo(video);
  });

  setupScroll();
  setupObserver();
  const next = videos[storedIndex()] || centeredVideo() || videos[0];
  active = next;
  markActive(next);

  let tries = 0;
  const start = () => {
    if (hidden || document.visibilityState !== 'visible' || !active) return;
    tries += 1;
    setActive(active, true);
    if (tries < 4) setTimeout(start, 180);
  };
  requestAnimationFrame(start);
}

function markActive(video) {
  videos.forEach((item) => item.closest('article.post-card')?.toggleAttribute('data-home-active', item === video));
  saveIndex();
}

window.addEventListener('wolvex:home-filter', onFilter);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    if (filter === 'videos') {
      hidden = true;
      saveIndex();
      stopEveryVideo();
    }
    return;
  }

  hidden = false;
  if (filter === 'videos') restoreAfterReturn();
});

document.addEventListener('DOMContentLoaded', () => {
  const p = getPage();
  if (!p) return;
  filter = storedFilter(p);
  if (filter === 'videos') mount(p);
});
