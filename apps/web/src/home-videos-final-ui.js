const FILTER_KEY = 'wolvex:home-active-filter';
const VIDEO_KEY = 'wolvex:home-active-video-index';
const VALID_FILTERS = new Set(['all', 'images', 'videos', 'phrases', 'saved']);

let currentFilter = 'all';
let homePage = null;
let videos = [];
let activeVideo = null;
let observer = null;
let scrollQueued = false;
let hidden = false;
let soundEnabled = false;
let internalPause = false;
let activeIndex = 0;

// Keep references to every video this module has ever bound.
// This also stops a video that was detached from the DOM by a React remount.
const knownVideos = new Set();

function isHome(page) {
  return page?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED';
}

function findHome() {
  return [...document.querySelectorAll('.dashboard-center')].find(isHome) || null;
}

function getVideos(page) {
  return [...(page?.querySelectorAll('.feed-list video.post-media') || [])];
}

function readFilter(page) {
  if (VALID_FILTERS.has(page?.dataset?.homeFilter)) return page.dataset.homeFilter;
  try {
    const value = localStorage.getItem(FILTER_KEY);
    return VALID_FILTERS.has(value) ? value : 'all';
  } catch {
    return 'all';
  }
}

function readSavedIndex() {
  try {
    const value = Number(sessionStorage.getItem(VIDEO_KEY));
    return Number.isInteger(value) && value >= 0 ? value : 0;
  } catch {
    return 0;
  }
}

function saveActiveIndex() {
  if (!activeVideo) return;
  const index = videos.indexOf(activeVideo);
  if (index < 0) return;
  activeIndex = index;
  try { sessionStorage.setItem(VIDEO_KEY, String(index)); } catch {}
}

function pauseVideo(video) {
  try { video?.pause(); } catch {}
}

function stopKnownVideos() {
  internalPause = true;

  knownVideos.forEach((video) => {
    pauseVideo(video);
    video.muted = true;
    video.defaultMuted = true;
    video.autoplay = false;
    video.removeAttribute('autoplay');
    video.setAttribute('muted', '');
  });

  // Also catch videos that appeared without being bound yet.
  document.querySelectorAll('video').forEach((video) => {
    pauseVideo(video);
    video.muted = true;
    video.defaultMuted = true;
    video.autoplay = false;
    video.removeAttribute('autoplay');
    video.setAttribute('muted', '');
    knownVideos.add(video);
  });

  internalPause = false;
}

function pauseAllExcept(video) {
  internalPause = true;
  videos.forEach((item) => {
    if (item !== video) pauseVideo(item);
  });
  internalPause = false;
}

function syncSoundButton(video) {
  const button = video?.closest('article.post-card')?.querySelector('[data-home-sound]');
  if (!button) return;

  const enabled = soundEnabled && video === activeVideo;
  button.textContent = enabled ? '🔊' : '🔇';
  button.setAttribute('aria-label', enabled ? 'Mute active video' : 'Enable sound');
  button.setAttribute('aria-pressed', String(enabled));
}

function syncSoundButtons() {
  videos.forEach(syncSoundButton);
}

function configureVideo(video) {
  knownVideos.add(video);
  video.controls = true;
  video.playsInline = true;
  video.loop = true;
  video.preload = 'auto';
  video.autoplay = false;
  video.removeAttribute('autoplay');
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.muted = true;
  video.defaultMuted = true;
  video.setAttribute('muted', '');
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

    if (video !== activeVideo) setActive(video, true);
    soundEnabled = !soundEnabled;

    if (soundEnabled && activeVideo) {
      // Sound is enabled only from a real user gesture.
      activeVideo.muted = false;
      activeVideo.defaultMuted = false;
      activeVideo.removeAttribute('muted');
      try { activeVideo.play()?.catch?.(() => {}); } catch {}
    } else if (activeVideo) {
      activeVideo.muted = true;
      activeVideo.defaultMuted = true;
      activeVideo.setAttribute('muted', '');
    }

    syncSoundButtons();
  });

  row.prepend(button);
  syncSoundButton(video);
}

function bindVideo(video) {
  configureVideo(video);
  addSoundButton(video.closest('article.post-card'), video);

  if (video.dataset.homePlaybackBound === 'true') return;
  video.dataset.homePlaybackBound = 'true';

  video.addEventListener('pause', () => {
    if (!internalPause && !hidden && video === activeVideo) {
      video.dataset.homeUserPaused = 'true';
    }
  });

  video.addEventListener('play', () => {
    if (video === activeVideo) {
      delete video.dataset.homeUserPaused;
      return;
    }

    // Any video that starts outside the manager becomes the only active video.
    setActive(video, false);
  });
}

function markActive(video) {
  videos.forEach((item) => {
    item.closest('article.post-card')?.toggleAttribute('data-home-active', item === video);
  });
}

function centeredVideo() {
  const feed = homePage?.querySelector('.feed-list');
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
    if (d < distance) {
      distance = d;
      best = video;
    }
  });

  return best;
}

function playOnly(video) {
  if (!video || hidden || document.visibilityState !== 'visible') return;

  internalPause = true;
  videos.forEach((item) => {
    if (item === video) return;
    pauseVideo(item);
    item.muted = true;
    item.defaultMuted = true;
    item.autoplay = false;
    item.removeAttribute('autoplay');
    item.setAttribute('muted', '');
  });
  internalPause = false;

  // Autoplay is controlled by play(), not by leaving autoplay on every element.
  video.autoplay = false;
  video.removeAttribute('autoplay');
  video.muted = true;
  video.defaultMuted = true;
  video.setAttribute('muted', '');

  try { video.play()?.catch?.(() => {}); } catch {}
}

function setActive(video, autoplay = true) {
  if (!video || !videos.includes(video)) return;

  if (activeVideo !== video) {
    pauseAllExcept(video);
    activeVideo = video;
    activeIndex = videos.indexOf(video);
    saveActiveIndex();
    delete video.dataset.homeUserPaused;
    markActive(video);
  }

  syncSoundButtons();
  if (autoplay) requestAnimationFrame(() => playOnly(video));
}

function setupObserver() {
  observer?.disconnect();

  const feed = homePage?.querySelector('.feed-list');
  if (!feed) return;

  observer = new IntersectionObserver(() => {
    if (currentFilter !== 'videos' || document.visibilityState !== 'visible' || hidden) return;

    const next = centeredVideo();
    if (next && next !== activeVideo) setActive(next, true);
  }, {
    root: feed,
    threshold: [0.65, 0.9]
  });

  videos.forEach((video) => observer.observe(video));
}

function setupScroll() {
  const feed = homePage?.querySelector('.feed-list');
  if (!feed || feed.dataset.homeVideoScroll === 'true') return;

  feed.dataset.homeVideoScroll = 'true';
  feed.addEventListener('scroll', () => {
    if (currentFilter !== 'videos' || document.visibilityState !== 'visible' || hidden || scrollQueued) return;

    scrollQueued = true;
    requestAnimationFrame(() => {
      scrollQueued = false;
      const next = centeredVideo();
      if (next && next !== activeVideo) setActive(next, true);
    });
  }, { passive: true });
}

function mount(page) {
  homePage = page;
  videos = getVideos(page);
  if (!videos.length) return;

  activeIndex = Math.min(readSavedIndex(), videos.length - 1);

  videos.forEach(bindVideo);
  setupScroll();
  setupObserver();

  const initial = videos[activeIndex] || centeredVideo() || videos[0];
  setActive(initial, true);
}

function cleanup() {
  observer?.disconnect();
  observer = null;
  stopKnownVideos();
  activeVideo = null;
  videos = [];
  homePage = null;
}

function restoreAfterReturn() {
  const page = findHome();
  if (!page || readFilter(page) !== 'videos') return;

  currentFilter = 'videos';
  homePage = page;

  // Kill every known/visible media element first, including detached React nodes.
  stopKnownVideos();

  videos = getVideos(page);
  if (!videos.length) return;

  videos.forEach(bindVideo);
  setupScroll();
  setupObserver();

  const saved = Math.min(readSavedIndex(), videos.length - 1);
  const next = videos[saved] || centeredVideo() || videos[0];

  activeVideo = next;
  activeIndex = videos.indexOf(next);
  saveActiveIndex();
  markActive(next);
  syncSoundButtons();

  // Always return to muted autoplay for exactly one video.
  soundEnabled = false;
  const start = () => {
    if (hidden || document.visibilityState !== 'visible' || !activeVideo) return;
    playOnly(activeVideo);
  };

  requestAnimationFrame(start);
  setTimeout(start, 120);
  setTimeout(start, 300);
}

function onFilter(event) {
  const page = event.detail?.page;
  if (!page || !isHome(page)) return;

  currentFilter = VALID_FILTERS.has(event.detail?.filter) ? event.detail.filter : 'all';
  try { localStorage.setItem(FILTER_KEY, currentFilter); } catch {}

  if (currentFilter === 'videos') mount(page);
  else cleanup();
}

window.addEventListener('wolvex:home-filter', onFilter);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    hidden = true;
    if (currentFilter === 'videos') saveActiveIndex();
    stopKnownVideos();
    return;
  }

  hidden = false;
  if (currentFilter === 'videos') restoreAfterReturn();
});

document.addEventListener('DOMContentLoaded', () => {
  const page = findHome();
  if (!page) return;

  currentFilter = readFilter(page);
  if (currentFilter === 'videos') mount(page);
});
