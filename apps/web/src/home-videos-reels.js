let homePage = null;
let activeFilter = null;
let observer = null;
let intersectionObserver = null;
let resizeObserver = null;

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

function playVideo(video) {
  video.muted = true;
  video.playsInline = true;
  video.loop = true;
  video.setAttribute('playsinline', '');
  video.setAttribute('autoplay', '');
  const result = video.play();
  if (result?.catch) result.catch(() => {});
  video.setAttribute('data-home-playing', 'true');
}

function setupVisibility(videos) {
  if (intersectionObserver) intersectionObserver.disconnect();
  intersectionObserver = new IntersectionObserver((entries) => {
    let best = null;
    for (const entry of entries) {
      const ratio = entry.intersectionRatio;
      if (entry.isIntersecting && (!best || ratio > best.intersectionRatio)) best = entry;
    }
    if (!best) return;
    const video = best.target;
    pauseAll(videos, video);
    playVideo(video);
    videos.forEach((item) => {
      const card = item.closest('article.post-card');
      card?.setAttribute('data-home-active', String(item === video));
    });
  }, { threshold: [0.35, 0.55, 0.75] });

  videos.forEach((video) => intersectionObserver.observe(video));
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
    video.playsInline = true;
    video.loop = true;
    video.preload = index < 2 ? 'auto' : 'metadata';
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.setAttribute('autoplay', '');
    video.controls = true;
    const card = video.closest('article.post-card');
    card?.setAttribute('data-home-reel', 'true');
    card?.setAttribute('data-home-reel-index', String(index + 1));
  });

  setupVisibility(videos);
  const first = videos[0];
  if (first && !first.hasAttribute('data-home-playing')) playVideo(first);
}

function exitReels(page) {
  const feed = page?.querySelector('.feed-list');
  if (!feed) return;
  feed.classList.remove('home-videos-reels', 'is-mobile');
  const videos = getVideos(page);
  pauseAll(videos);
  videos.forEach((video) => {
    video.removeAttribute('data-home-playing');
    const card = video.closest('article.post-card');
    card?.removeAttribute('data-home-active');
    card?.removeAttribute('data-home-reel');
    card?.removeAttribute('data-home-reel-index');
  });
  if (intersectionObserver) {
    intersectionObserver.disconnect();
    intersectionObserver = null;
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