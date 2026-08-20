const FILTER_STORAGE_KEY = 'wolvex:home-active-filter';
const VIDEO_INDEX_KEY = 'wolvex:home-active-video-index';
const VALID_FILTERS = new Set(['all', 'images', 'videos', 'phrases', 'saved']);

let currentFilter = 'all';
let page = null;
let videos = [];
let active = null;
let observer = null;
let soundEnabled = false;
let internalPause = false;
let scrollFrame = 0;
let hidden = false;

const isHome = (p) => p?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED';
const getPage = () => [...document.querySelectorAll('.dashboard-center')].find(isHome) || null;
const getVideos = (p) => [...(p?.querySelectorAll('.feed-list video.post-media') || [])];

function readFilter(p) {
  const v = p?.dataset?.homeFilter;
  if (VALID_FILTERS.has(v)) return v;
  try {
    const s = window.localStorage.getItem(FILTER_STORAGE_KEY);
    return VALID_FILTERS.has(s) ? s : 'all';
  } catch {
    return 'all';
  }
}

function readSavedIndex() {
  try {
    const n = Number(window.sessionStorage.getItem(VIDEO_INDEX_KEY));
    return Number.isInteger(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

function saveActiveIndex() {
  if (!videos.length || !active) return;
  const index = videos.indexOf(active);
  if (index < 0) return;
  try {
    window.sessionStorage.setItem(VIDEO_INDEX_KEY, String(index));
  } catch {}
}

function setButton(video) {
  const button = video?.closest('article.post-card')?.querySelector('[data-home-sound]');
  if (!button) return;
  const enabled = soundEnabled && video === active;
  button.textContent = enabled ? '🔊' : '🔇';
  button.setAttribute('aria-label', enabled ? 'Mute active video' : 'Enable sound');
  button.setAttribute('aria-pressed', String(enabled));
}

function syncButtons() {
  videos.forEach(setButton);
}

function pauseVideo(video) {
  if (!video) return;
  try { video.pause(); } catch {}
}

function stopAllVideos() {
  internalPause = true;
  document.querySelectorAll('video').forEach((video) => {
    pauseVideo(video);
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
  videos.forEach((video) => {
    if (video !== except) pauseVideo(video);
  });
  internalPause = false;
}

function applyState({ muted = false } = {}) {
  videos.forEach((video) => {
    const isActive = video === active;
    video.controls = true;
    video.playsInline = true;
    video.loop = true;
    video.autoplay = false;
    video.removeAttribute('autoplay');

    const shouldMute = muted || !soundEnabled || !isActive;
    video.muted = shouldMute;
    video.defaultMuted = shouldMute;
    if (shouldMute) video.setAttribute('muted', '');
    else video.removeAttribute('muted');
  });

  if (active && !muted) {
    active.autoplay = true;
    active.setAttribute('autoplay', '');
  }

  syncButtons();
}

function playActive({ mutedFirst = true } = {}) {
  if (!active || document.visibilityState !== 'visible') return;

  applyState({ muted: mutedFirst });

  try {
    const result = active.play();
    if (result?.catch) {
      result.catch(() => {});
    }
  } catch {}
}

function ensureSoundButton(card, video) {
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

    soundEnabled = !soundEnabled;
    applyState();
    if (soundEnabled) playActive({ mutedFirst: false });
  });

  row.prepend(button);
  setButton(video);
}

function bindVideo(video) {
  if (video.dataset.homePlaybackBound === 'true') return;
  video.dataset.homePlaybackBound = 'true';

  video.addEventListener('pause', () => {
    if (internalPause || hidden || video !== active) return;
    video.dataset.homeUserPaused = 'true';
  });

  video.addEventListener('play', () => {
    if (video === active) {
      delete video.dataset.homeUserPaused;
      return;
    }
    setActive(video, false, true);
  });
}

function centeredVideo() {
  const feed = page?.querySelector('.feed-list');
  if (!feed) return null;
  const frame = feed.getBoundingClientRect();
  const centerY = frame.top + frame.height / 2;

  let best = null;
  let distance = Infinity;

  videos.forEach((video) => {
    const card = video.closest('article.post-card');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    if (rect.bottom <= frame.top || rect.top >= frame.bottom) return;

    const d = Math.abs(rect.top + rect.height / 2 - centerY);
    if (d < distance) {
      distance = d;
      best = video;
    }
  });

  return best;
}

function markActive(video) {
  videos.forEach((item) => {
    item.closest('article.post-card')?.toggleAttribute('data-home-active', item === video);
  });
}

function setActive(video, play = true, force = false) {
  if (!video || !videos.includes(video)) return;

  if (active === video && !force) {
    markActive(video);
    applyState();
    if (play) playActive({ mutedFirst: true });
    return;
  }

  pauseOthers(video);
  active = video;
  delete active.dataset.homeUserPaused;
  saveActiveIndex();
  markActive(video);
  applyState({ muted: true });

  if (play && document.visibilityState === 'visible') {
    requestAnimationFrame(() => playActive({ mutedFirst: true }));
  }
}

function setupObserver() {
  if (observer) {
    try { observer.disconnect(); } catch {}
    observer = null;
  }

  const feed = page?.querySelector('.feed-list');
  if (!feed) return;

  observer = new IntersectionObserver(() => {
    if (currentFilter !== 'videos' || document.visibilityState !== 'visible') return;
    const next = centeredVideo();
    if (next && next !== active) setActive(next, true);
  }, { root: feed, threshold: [0.65, 0.9] });

  videos.forEach((video) => observer.observe(video));
}

function scheduleScroll() {
  if (scrollFrame) return;

  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    if (currentFilter !== 'videos' || document.visibilityState !== 'visible') return;

    const next = centeredVideo();
    if (next && next !== active) setActive(next, true);
  });
}

function mount(p) {
  if (!p || !isHome(p) || currentFilter !== 'videos') return;

  page = p;
  videos = getVideos(page);
  if (!videos.length) return;

  const savedIndex = readSavedIndex();

  videos.forEach((video) => {
    video.controls = true;
    video.playsInline = true;
    video.loop = true;
    video.preload = 'auto';
    video.autoplay = false;
    video.removeAttribute('autoplay');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');

    const card = video.closest('article.post-card');
    if (card) ensureSoundButton(card, video);
    bindVideo(video);
  });

  const feed = page.querySelector('.feed-list');
  if (feed && !feed.dataset.homeVideoPlaybackBound) {
    feed.dataset.homeVideoPlaybackBound = 'true';
    feed.addEventListener('scroll', scheduleScroll, { passive: true });
  }

  setupObserver();

  const next = videos[savedIndex] || centeredVideo() || videos[0];
  setActive(next, true, true);
}

function cleanup() {
  if (observer) {
    try { observer.disconnect(); } catch {}
    observer = null;
  }

  if (scrollFrame) {
    cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
  }

  stopAllVideos();
  active = null;
  videos = [];
  page = null;
}

function handleFilter(event) {
  const p = event.detail?.page;
  if (!p || !isHome(p)) return;

  currentFilter = VALID_FILTERS.has(event.detail?.filter) ? event.detail.filter : 'all';
  try { window.localStorage.setItem(FILTER_STORAGE_KEY, currentFilter); } catch {}

  if (currentFilter === 'videos') {
    mount(p);
  } else {
    cleanup();
  }
}

function restoreVideosAfterReturn() {
  const p = getPage();
  if (!p || readFilter(p) !== 'videos') return;

  currentFilter = 'videos';
  page = p;
  stopAllVideos();
  videos = getVideos(page);
  if (!videos.length) return;

  videos.forEach((video) => {
    video.controls = true;
    video.playsInline = true;
    video.loop = true;
    video.preload = 'auto';
    video.autoplay = false;
    video.removeAttribute('autoplay');
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');

    const card = video.closest('article.post-card');
    if (card) ensureSoundButton(card, video);
    bindVideo(video);
  });

  const savedIndex = readSavedIndex();
  const next = videos[savedIndex] || centeredVideo() || videos[0];
  if (!next) return;

  pauseOthers(next);
  active = next;
  markActive(active);
  saveActiveIndex();

  let attempts = 0;
  const attempt = () => {
    if (document.visibilityState !== 'visible' || currentFilter !== 'videos' || !active) return;
    attempts += 1;
    playActive({ mutedFirst: true });
    if (attempts < 4) setTimeout(attempt, attempts * 150);
  };

  requestAnimationFrame(attempt);
}

window.addEventListener('wolvex:home-filter', handleFilter);

window.addEventListener('pageshow', (event) => {
  if (event.persisted && currentFilter === 'videos') restoreVideosAfterReturn();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    if (currentFilter === 'videos') {
      hidden = true;
      saveActiveIndex();
      stopAllVideos();
    }
    return;
  }

  hidden = false;
  if (currentFilter === 'videos') restoreVideosAfterReturn();
});

document.addEventListener('DOMContentLoaded', () => {
  const p = getPage();
  if (!p) return;

  currentFilter = readFilter(p);
  if (currentFilter === 'videos') mount(p);
});
