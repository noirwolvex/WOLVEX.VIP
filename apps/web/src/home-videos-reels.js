let homePage = null;
let activeFilter = null;
let observer = null;
let intersectionObserver = null;
let resizeObserver = null;
let feedScrollHandler = null;

function isHome(page) {
  return page?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED';
}

function getVideoCards(page) {
  return [...(page?.querySelectorAll('.feed-list article.post-card') || [])]
    .filter((card) => card.querySelector('video.post-media'));
}

function getVideos(page) {
  return getVideoCards(page).map((card) => card.querySelector('video.post-media')).filter(Boolean);
}

function pauseAll(videos, except = null) {
  videos.forEach((video) => {
    if (video !== except) {
      try { video.pause(); } catch {}
      video.removeAttribute('data-home-playing');
    }
  });
}

async function playVideo(video) {
  if (!video) return;
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.loop = true;
  video.autoplay = true;
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.setAttribute('autoplay', '');
  try { video.load(); } catch {}
  try {
    await video.play();
    video.setAttribute('data-home-playing', 'true');
    video.removeAttribute('data-home-autoplay-blocked');
  } catch {
    video.setAttribute('data-home-autoplay-blocked', 'true');
  }
}

function markActive(video, videos) {
  pauseAll(videos, video);
  videos.forEach((item) => {
    const card = item.closest('article.post-card');
    card?.toggleAttribute('data-home-active', item === video);
  });
  playVideo(video);
}

function playCentered(page, videos) {
  const feed = page?.querySelector('.feed-list');
  if (!feed || !videos.length) return;
  const feedRect = feed.getBoundingClientRect();
  const centerY = feedRect.top + feedRect.height / 2;
  let best = null;
  let bestDistance = Infinity;
  videos.forEach((video) => {
    const card = video.closest('article.post-card');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const visible = rect.bottom > feedRect.top && rect.top < feedRect.bottom;
    if (!visible) return;
    const distance = Math.abs((rect.top + rect.height / 2) - centerY);
    if (distance < bestDistance) {
      best = video;
      bestDistance = distance;
    }
  });
  if (best) markActive(best, videos);
}

function setupVisibility(page, videos) {
  const feed = page?.querySelector('.feed-list');
  if (!feed) return;
  if (intersectionObserver) intersectionObserver.disconnect();
  intersectionObserver = new IntersectionObserver((entries) => {
    let best = null;
    for (const entry of entries) {
      if (entry.isIntersecting && (!best || entry.intersectionRatio > best.intersectionRatio)) best = entry;
    }
    if (best) markActive(best.target, videos);
  }, { root: feed, threshold: [0.5, 0.7, 0.9] });
  videos.forEach((video) => intersectionObserver.observe(video.closest('article.post-card') || video));
}

function setupScrollFallback(page, videos) {
  const feed = page?.querySelector('.feed-list');
  if (!feed) return;
  if (feedScrollHandler) feed.removeEventListener('scroll', feedScrollHandler);
  let raf = 0;
  feedScrollHandler = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => playCentered(page, videos));
  };
  feed.addEventListener('scroll', feedScrollHandler, { passive: true });
}

function setupAutoplayRecovery(page, videos) {
  const retry = () => {
    if (activeFilter !== 'videos') return;
    playCentered(page, videos);
  };
  ['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach((event) => document.addEventListener(event, retry, { passive: true }));
  document.addEventListener('visibilitychange', retry);
}

function enterReels(page) {
  const feed = page?.querySelector('.feed-list');
  if (!feed) return;
  const cards = getVideoCards(page);
  if (!cards.length) {
    feed.classList.remove('home-videos-reels', 'is-mobile');
    return;
  }
  feed.classList.add('home-videos-reels');
  feed.classList.toggle('is-mobile', window.innerWidth <= 820);

  cards.forEach((card, index) => {
    const video = card.querySelector('video.post-media');
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.loop = true;
    video.preload = index < 2 ? 'auto' : 'metadata';
    video.controls = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.setAttribute('autoplay', '');
    card.dataset.homeReel = 'true';
    card.dataset.homeReelIndex = String(index + 1);
    video.addEventListener('loadeddata', () => {
      if (activeFilter === 'videos') playCentered(page, getVideos(page));
    }, { once: true });
    video.addEventListener('click', () => {
      if (video.paused) playVideo(video);
    });
  });

  const videos = getVideos(page);
  setupVisibility(page, videos);
  setupScrollFallback(page, videos);
  setupAutoplayRecovery(page, videos);
  requestAnimationFrame(() => playCentered(page, videos));
  setTimeout(() => playCentered(page, videos), 120);
}

function exitReels(page) {
  const feed = page?.querySelector('.feed-list');
  if (!feed) return;
  feed.classList.remove('home-videos-reels', 'is-mobile');
  const videos = getVideos(page);
  pauseAll(videos);
  getVideoCards(page).forEach((card) => {
    delete card.dataset.homeReel;
    delete card.dataset.homeReelIndex;
    card.removeAttribute('data-home-active');
  });
  if (intersectionObserver) { intersectionObserver.disconnect(); intersectionObserver = null; }
  if (feedScrollHandler) { feed.removeEventListener('scroll', feedScrollHandler); feedScrollHandler = null; }
}

function apply(page, filter) {
  if (!page) return;
  activeFilter = filter;
  if (filter === 'videos') enterReels(page);
  else exitReels(page);
}

window.addEventListener('wolvex:home-filter', (event) => {
  if (!homePage || event.detail?.page !== homePage) return;
  apply(homePage, event.detail.filter);
});

function sync() {
  const candidate = [...document.querySelectorAll('.dashboard-center')].find(isHome);
  if (!candidate) {
    if (homePage) exitReels(homePage);
    homePage = null;
    activeFilter = null;
    if (intersectionObserver) intersectionObserver.disconnect();
    if (resizeObserver) resizeObserver.disconnect();
    return;
  }
  if (candidate !== homePage) {
    if (homePage) exitReels(homePage);
    homePage = candidate;
  }
  if (activeFilter) apply(homePage, activeFilter);
}

observer = new MutationObserver(() => sync());
observer.observe(document.body, { childList: true, subtree: true });
resizeObserver = new ResizeObserver(() => {
  if (!homePage || activeFilter !== 'videos') return;
  homePage.querySelector('.feed-list')?.classList.toggle('is-mobile', window.innerWidth <= 820);
});
resizeObserver.observe(document.documentElement);
sync();
