const FILTER_KEY = 'wolvex:home-active-filter';
const INDEX_KEY = 'wolvex:home-active-video-index';
const VALID_FILTERS = new Set(['all', 'images', 'videos', 'phrases', 'saved']);

let home = null;
let feed = null;
let videos = [];
let activeVideo = null;
let observer = null;
let scrollFrame = 0;
let hidden = false;
let internalPause = false;
let soundEnabled = false;
let savedIndex = 0;
const knownVideos = new Set();

const isHome = (page) => page?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED';
const getHome = () => [...document.querySelectorAll('.dashboard-center')].find(isHome) || null;
const getVideos = (page) => [...(page?.querySelectorAll('.feed-list video.post-media') || [])];

function readFilter(page) {
  const value = page?.dataset?.homeFilter;
  if (VALID_FILTERS.has(value)) return value;
  try {
    const stored = localStorage.getItem(FILTER_KEY);
    return VALID_FILTERS.has(stored) ? stored : 'all';
  } catch {
    return 'all';
  }
}

function readIndex() {
  try {
    const value = Number(sessionStorage.getItem(INDEX_KEY));
    return Number.isInteger(value) && value >= 0 ? value : 0;
  } catch {
    return 0;
  }
}

function writeIndex(index) {
  savedIndex = Math.max(0, index);
  try { sessionStorage.setItem(INDEX_KEY, String(savedIndex)); } catch {}
}

function pauseVideo(video) {
  if (!video) return;
  try { video.pause(); } catch {}
}

function hardStop(video) {
  if (!video) return;
  pauseVideo(video);
  video.muted = true;
  video.defaultMuted = true;
  video.autoplay = false;
  video.removeAttribute('autoplay');
  video.setAttribute('muted', '');
}

function stopEverything() {
  internalPause = true;
  knownVideos.forEach(hardStop);
  document.querySelectorAll('video').forEach(hardStop);
  internalPause = false;
}

function pauseOthers(except = null) {
  internalPause = true;
  knownVideos.forEach((video) => {
    if (video !== except) pauseVideo(video);
  });
  videos.forEach((video) => {
    if (video !== except) pauseVideo(video);
  });
  internalPause = false;
}

function setCardActive(video) {
  videos.forEach((item) => {
    item.closest('article.post-card')?.toggleAttribute('data-home-active', item === video);
  });
}

function syncSoundButton(video) {
  const button = video?.closest('article.post-card')?.querySelector('[data-home-top-sound]');
  if (!button) return;
  const enabled = soundEnabled && video === activeVideo;
  button.textContent = enabled ? '🔊' : '🔇';
  button.setAttribute('aria-label', enabled ? 'Mute video' : 'Enable sound');
  button.setAttribute('aria-pressed', String(enabled));
}

function syncSoundButtons() {
  videos.forEach(syncSoundButton);
}

function applyAudioState(muteAll = false) {
  videos.forEach((video) => {
    const muted = muteAll || !(soundEnabled && video === activeVideo);
    video.controls = true;
    video.playsInline = true;
    video.loop = true;
    video.muted = muted;
    video.defaultMuted = muted;
    if (muted) video.setAttribute('muted', '');
    else video.removeAttribute('muted');
  });
  syncSoundButtons();
}

function playActive() {
  if (!activeVideo || hidden || document.visibilityState !== 'visible') return Promise.resolve(false);
  applyAudioState(true);
  try {
    const result = activeVideo.play();
    if (result?.then) return result.then(() => true).catch(() => false);
  } catch {}
  return Promise.resolve(true);
}

function startActiveWithRetry() {
  if (!activeVideo) return;
  const token = activeVideo;
  const attempt = () => {
    if (hidden || document.visibilityState !== 'visible' || activeVideo !== token) return;
    playActive();
  };
  requestAnimationFrame(attempt);
  [120, 300, 650].forEach((delay) => setTimeout(attempt, delay));
}

function chooseCenteredVideo() {
  if (!feed || !videos.length) return null;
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

function removeLegacySoundButtons(card) {
  card?.querySelectorAll('.explore-interaction-row [data-home-sound], .explore-interaction-row .home-video-sound-button').forEach((button) => button.remove());
}

function addTopSoundButton(card, video) {
  if (!card) return;
  removeLegacySoundButtons(card);
  let button = card.querySelector('[data-home-top-sound]');
  if (!button) {
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'home-video-top-sound';
    button.dataset.homeTopSound = 'true';
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (video !== activeVideo) selectVideo(video, true);
      soundEnabled = !soundEnabled;
      applyAudioState(false);
      if (soundEnabled) {
        try { activeVideo?.play()?.catch?.(() => {}); } catch {}
      }
    });
    card.appendChild(button);
  }
  syncSoundButton(video);
}

function bindVideo(video) {
  if (video.dataset.homePlaybackBound === 'true') return;
  video.dataset.homePlaybackBound = 'true';
  knownVideos.add(video);

  video.addEventListener('play', () => {
    if (internalPause) return;
    if (video !== activeVideo) {
      internalPause = true;
      pauseVideo(video);
      internalPause = false;
      return;
    }
    delete video.dataset.homeUserPaused;
  });

  video.addEventListener('pause', () => {
    if (internalPause || hidden || video !== activeVideo) return;
    video.dataset.homeUserPaused = 'true';
  });
}

function refreshVideos() {
  home = getHome();
  feed = home?.querySelector('.feed-list') || null;
  videos = getVideos(home);
  videos.forEach((video) => {
    knownVideos.add(video);
    video.controls = true;
    video.playsInline = true;
    video.loop = true;
    video.preload = 'auto';
    video.autoplay = false;
    video.removeAttribute('autoplay');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    const card = video.closest('article.post-card');
    addTopSoundButton(card, video);
    bindVideo(video);
  });
}

function setupObserver() {
  observer?.disconnect();
  observer = null;
  if (!feed || !videos.length) return;
  observer = new IntersectionObserver(() => {
    if (hidden || document.visibilityState !== 'visible' || readFilter(home) !== 'videos') return;
    const next = chooseCenteredVideo();
    if (next && next !== activeVideo) selectVideo(next, true);
  }, { root: feed, threshold: [0.65, 0.9] });
  videos.forEach((video) => observer.observe(video));
}

function setupScroll() {
  if (!feed || feed.dataset.homeVideoController === 'true') return;
  feed.dataset.homeVideoController = 'true';
  feed.addEventListener('scroll', () => {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      if (hidden || document.visibilityState !== 'visible' || readFilter(home) !== 'videos') return;
      const next = chooseCenteredVideo();
      if (next && next !== activeVideo) selectVideo(next, true);
    });
  }, { passive: true });
}

function selectVideo(video, autoplay = true) {
  if (!video || !videos.includes(video)) return;
  if (activeVideo !== video) {
    pauseOthers(video);
    activeVideo = video;
    writeIndex(videos.indexOf(video));
    delete video.dataset.homeUserPaused;
    setCardActive(video);
    applyAudioState(true);
  }
  if (autoplay) startActiveWithRetry();
}

function mount() {
  refreshVideos();
  if (!home || !feed || readFilter(home) !== 'videos' || !videos.length) return;
  setupScroll();
  setupObserver();
  const stored = readIndex();
  const next = videos[stored] || chooseCenteredVideo() || videos[0];
  selectVideo(next, true);
}

function cleanup() {
  observer?.disconnect();
  observer = null;
  if (scrollFrame) cancelAnimationFrame(scrollFrame);
  scrollFrame = 0;
  stopEverything();
  activeVideo = null;
  videos = [];
  home = null;
  feed = null;
}

function handleFilter(event) {
  const page = event.detail?.page;
  const nextFilter = event.detail?.filter;
  if (!page || !isHome(page) || !VALID_FILTERS.has(nextFilter)) return;
  if (nextFilter === 'videos') mount();
  else cleanup();
}

function recoverFromHidden() {
  if (readFilter(getHome()) !== 'videos') return;
  refreshVideos();
  if (!videos.length) return;
  stopEverything();
  const stored = readIndex();
  const next = videos[stored] || chooseCenteredVideo() || videos[0];
  activeVideo = null;
  selectVideo(next, true);
}

window.addEventListener('wolvex:home-filter', handleFilter);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    if (readFilter(getHome()) === 'videos') {
      hidden = true;
      if (activeVideo && videos.includes(activeVideo)) writeIndex(videos.indexOf(activeVideo));
      stopEverything();
    }
    return;
  }
  hidden = false;
  if (readFilter(getHome()) === 'videos') recoverFromHidden();
});

document.addEventListener('DOMContentLoaded', () => {
  const page = getHome();
  if (page && readFilter(page) === 'videos') mount();
});
