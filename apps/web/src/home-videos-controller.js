const FILTER_KEY = 'wolvex:home-active-filter';
const INDEX_KEY = 'wolvex:home-active-video-index-v2';
const VALID_FILTERS = new Set(['all', 'images', 'videos', 'phrases', 'saved']);

let page = null;
let feed = null;
let videos = [];
let activeIndex = 0;
let activeVideo = null;
let observer = null;
let scrollFrame = 0;
let hidden = false;
let soundOn = false;
let rootObserver = null;
let resumeTimer = 0;

const isHome = (node) => node?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED';
const getHome = () => [...document.querySelectorAll('.dashboard-center')].find(isHome) || null;
const getVideos = (node) => [...(node?.querySelectorAll('.feed-list video.post-media') || [])];

function readFilter() {
  const node = getHome();
  if (VALID_FILTERS.has(node?.dataset?.homeFilter)) return node.dataset.homeFilter;
  try {
    const value = localStorage.getItem(FILTER_KEY);
    return VALID_FILTERS.has(value) ? value : 'all';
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

function saveIndex(index) {
  activeIndex = Math.max(0, index);
  try { sessionStorage.setItem(INDEX_KEY, String(activeIndex)); } catch {}
}

function stop(video) {
  if (!video) return;
  try { video.pause(); } catch {}
  video.muted = true;
  video.defaultMuted = true;
  video.autoplay = false;
  video.removeAttribute('autoplay');
  video.setAttribute('muted', '');
}

function stopAllVideos() {
  document.querySelectorAll('video').forEach(stop);
}

function pauseOthers(except) {
  document.querySelectorAll('video').forEach((video) => {
    if (video !== except) {
      try { video.pause(); } catch {}
    }
  });
}

function clearLowerSoundButtons() {
  feed?.querySelectorAll('.explore-interaction-row [data-home-sound], .explore-interaction-row .home-video-sound-button').forEach((node) => node.remove());
}

function syncTopSoundButtons() {
  videos.forEach((video) => {
    const button = video.closest('article.post-card')?.querySelector('[data-home-video-sound]');
    if (!button) return;
    const enabled = soundOn && video === activeVideo;
    button.textContent = enabled ? '🔊' : '🔇';
    button.setAttribute('aria-label', enabled ? 'Mute video' : 'Enable sound');
    button.setAttribute('aria-pressed', String(enabled));
  });
}

function addTopSoundButton(card, video) {
  if (!card) return;
  let button = card.querySelector('[data-home-video-sound]');
  if (!button) {
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'home-video-top-sound';
    button.dataset.homeVideoSound = 'true';
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (activeVideo !== video) activate(video);
      soundOn = !soundOn;
      applyMuteState();
      if (soundOn) playActive();
    });
    card.appendChild(button);
  }
}

function applyMuteState() {
  videos.forEach((video) => {
    const muted = !(soundOn && video === activeVideo);
    video.controls = true;
    video.playsInline = true;
    video.loop = true;
    video.muted = muted;
    video.defaultMuted = muted;
    if (muted) video.setAttribute('muted', '');
    else video.removeAttribute('muted');
  });
  syncTopSoundButtons();
}

function playActive() {
  if (!activeVideo || hidden || document.visibilityState !== 'visible') return;
  pauseOthers(activeVideo);
  applyMuteState();
  try {
    const promise = activeVideo.play();
    promise?.catch?.(() => {});
  } catch {}
}

function playActiveWithRetry(video = activeVideo) {
  if (!video) return;
  const token = video;
  const attempt = () => {
    if (hidden || document.visibilityState !== 'visible' || activeVideo !== token) return;
    playActive();
  };
  requestAnimationFrame(attempt);
  [100, 250, 500, 900].forEach((delay) => setTimeout(attempt, delay));
}

function activate(video) {
  if (!video || !videos.includes(video)) return;
  const index = videos.indexOf(video);
  if (activeVideo !== video) {
    pauseOthers(video);
    activeVideo = video;
    saveIndex(index);
    videos.forEach((item) => {
      item.closest('article.post-card')?.toggleAttribute('data-home-active', item === activeVideo);
    });
  }
  applyMuteState();
  playActiveWithRetry(video);
}

function centeredVideo() {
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
    if (d < distance) {
      distance = d;
      best = video;
    }
  });
  return best;
}

function refresh() {
  page = getHome();
  feed = page?.querySelector('.feed-list') || null;
  videos = getVideos(page);
  clearLowerSoundButtons();
  videos.forEach((video) => {
    video.controls = true;
    video.playsInline = true;
    video.loop = true;
    video.preload = 'auto';
    video.autoplay = false;
    video.removeAttribute('autoplay');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    addTopSoundButton(video.closest('article.post-card'), video);
  });
  if (activeVideo && !videos.includes(activeVideo)) activeVideo = null;
}

function setupScroll() {
  if (!feed || feed.dataset.homeVideoController === 'true') return;
  feed.dataset.homeVideoController = 'true';
  feed.addEventListener('scroll', () => {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      if (hidden || readFilter() !== 'videos') return;
      const next = centeredVideo();
      if (next && next !== activeVideo) activate(next);
    });
  }, { passive: true });
}

function setupObserver() {
  observer?.disconnect();
  observer = null;
  if (!feed || !videos.length) return;
  observer = new IntersectionObserver(() => {
    if (hidden || document.visibilityState !== 'visible' || readFilter() !== 'videos') return;
    const next = centeredVideo();
    if (next && next !== activeVideo) activate(next);
  }, { root: feed, threshold: [0.65, 0.9] });
  videos.forEach((video) => observer.observe(video));
}

function mount(forceNew = false) {
  refresh();
  if (!page || !feed || readFilter() !== 'videos' || !videos.length) return;
  setupScroll();
  setupObserver();

  if (!forceNew && activeVideo && videos.includes(activeVideo)) {
    playActiveWithRetry(activeVideo);
    return;
  }

  const next = videos[readIndex()] || centeredVideo() || videos[0];
  stopAllVideos();
  activeVideo = null;
  activate(next);
}

function scheduleResume() {
  clearTimeout(resumeTimer);
  const attempt = () => {
    if (hidden || document.visibilityState !== 'visible' || readFilter() !== 'videos') return;
    const current = getHome();
    const currentVideos = getVideos(current);
    if (!current || !currentVideos.length) {
      resumeTimer = setTimeout(attempt, 100);
      return;
    }
    mount(true);
  };
  requestAnimationFrame(attempt);
  resumeTimer = setTimeout(attempt, 120);
  setTimeout(attempt, 350);
  setTimeout(attempt, 700);
}

function teardown() {
  observer?.disconnect();
  observer = null;
  if (scrollFrame) cancelAnimationFrame(scrollFrame);
  scrollFrame = 0;
  clearTimeout(resumeTimer);
  stopAllVideos();
  activeVideo = null;
  soundOn = false;
  hidden = false;
  videos = [];
  page = null;
  feed = null;
}

function restoreAfterReturn() {
  hidden = false;
  if (readFilter() !== 'videos') return;
  activeVideo = null;
  scheduleResume();
}

function handleFilter(event) {
  const target = event.detail?.page;
  const nextFilter = event.detail?.filter;
  if (!target || !isHome(target) || !VALID_FILTERS.has(nextFilter)) return;
  if (nextFilter === 'videos') mount(true);
  else teardown();
}

window.addEventListener('wolvex:home-filter', handleFilter);

window.addEventListener('hashchange', () => {
  if (window.location.hash !== '#/home') teardown();
});
window.addEventListener('popstate', () => {
  if (window.location.hash !== '#/home') teardown();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    if (readFilter() === 'videos') {
      hidden = true;
      if (activeVideo && videos.includes(activeVideo)) saveIndex(videos.indexOf(activeVideo));
      stopAllVideos();
    }
    return;
  }
  if (readFilter() === 'videos' && getHome()) restoreAfterReturn();
});

window.addEventListener('pagehide', () => {
  if (readFilter() === 'videos') teardown();
});

document.addEventListener('DOMContentLoaded', () => {
  const root = document.getElementById('root');
  if (root) {
    rootObserver = new MutationObserver(() => {
      const currentHome = getHome();
      const currentVideos = getVideos(currentHome);

      if (!currentHome || readFilter() !== 'videos') {
        if (page || activeVideo || feed || videos.length) teardown();
        return;
      }

      if (hidden) return;

      const changed = currentVideos.length !== videos.length || (activeVideo && !currentVideos.includes(activeVideo));
      if (changed) mount(false);
    });
    rootObserver.observe(root, { childList: true, subtree: true });
  }
  if (readFilter() === 'videos') mount(true);
});
