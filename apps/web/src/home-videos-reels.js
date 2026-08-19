let homePage = null;
let activeFilter = null;
let observer = null;
let intersectionObserver = null;
let resizeObserver = null;
let feedScrollHandler = null;

function isHome(page) {
  return page?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED';
}

function getVideos(page) {
  return [...(page?.querySelectorAll('.feed-list article.post-card') || [])]
    .filter((card) => card.querySelector('video.post-media, video'));
}

function pauseAll(videos, except = null) {
  videos.forEach((video) => {
    if (video !== except) {
      video.pause();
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
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.setAttribute('autoplay', '');
  try {
    if (video.readyState < 2) video.load();
    await video.play();
    video.setAttribute('data-home-playing', 'true');
  } catch {
    video.setAttribute('data-home-autoplay-blocked', 'true');
  }
}

function markActive(video, videos) {
  pauseAll(videos, video);
  videos.forEach((item) => {
    const card = item.closest('article.post-card');
    card?.setAttribute('data-home-active', String(item === video));
  });
  playVideo(video);
}

function setupVisibility(feed, videos) {
  if (intersectionObserver) intersectionObserver.disconnect();
  intersectionObserver = new IntersectionObserver((entries) => {
    let best = null;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      if (!best || entry.intersectionRatio > best.intersectionRatio) best = entry;
    }
    if (best) markActive(best.target, videos);
  }, {
    root: feed,
    threshold: [0.45, 0.65, 0.8, 0.95],
  });
  videos.forEach((video) => intersectionObserver.observe(video.closest('article.post-card') || video));
}

function setupScrollFallback(feed, videos) {
  if (feedScrollHandler) feed.removeEventListener('scroll', feedScrollHandler);
  let raf = 0;
  feedScrollHandler = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      let bestCard = null;
      let bestDistance = Infinity;
      const feedRect = feed.getBoundingClientRect();
      const target = feedRect.top + feedRect.height / 2;
      videos.forEach((video) => {
        const card = video.closest('article.post-card');
        if (!card) return;
        const rect = card.getBoundingClientRect();
        const center = rect.top + rect.height / 2;
        const distance = Math.abs(center - target);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestCard = card;
        }
      });
      const video = bestCard?.querySelector('video.post-media, video');
      if (video) markActive(video, videos);
    });
  };
  feed.addEventListener('scroll', feedScrollHandler, { passive: true });
}

function enterReels(page) {
  const feed = page?.querySelector('.feed-list');
  if (!feed) return;
  const videos = getVideos(page);
  if (!videos.length) {
    feed.classList.remove('home-videos-reels');
    return;
  }

  feed.classList.add('home-videos-reels');
  feed.classList.toggle('is-mobile', window.innerWidth <= 820);

  videos.forEach((video, index) => {
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.loop = true;
    video.preload = index < 2 ? 'auto' : 'metadata';
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.setAttribute('autoplay', '');
    video.controls = true;
    const card = video.closest('article.post-card');
    card?.setAttribute('data-home-reel', 'true');
    card?.setAttribute('data-home-reel-index', String(index + 1));
    video.addEventListener('click', () => {
      if (video.paused) playVideo(video);
    });
  });

  const cards = videos.map((video) => video.closest('article.post-card')).filter(Boolean);
  setupVisibility(feed, videos);
  setupScrollFallback(feed, videos);

  const firstCard = cards[0];
  const first = firstCard?.querySelector('video.post-media, video');
  if (first) {
    feed.scrollTo({ top: Math.max(0, firstCard.offsetTop - 8), behavior: 'auto' });
    markActive(first, videos);
  }
}

function exitReels(page) {
  const feed = page?.querySelector('.feed-list');
  if (!feed) return;
  feed.classList.remove('home-videos-reels', 'is-mobile');
  const videos = getVideos(page);
  pauseAll(videos);
  videos.forEach((video) => {
    video.removeAttribute('data-home-playing');
    video.removeAttribute('data-home-autoplay-blocked');
    const card = video.closest('article.post-card');
    card?.removeAttribute('data-home-active');
    card?.removeAttribute('data-home-reel');
    card?.removeAttribute('data-home-reel-index');
  });
  if (intersectionObserver) {
    intersectionObserver.disconnect();
    intersectionObserver = null;
  }
  if (feedScrollHandler) {
    feed.removeEventListener('scroll', feedScrollHandler);
    feedScrollHandler = null;
  }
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
