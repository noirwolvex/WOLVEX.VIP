let activePage = null;
let activeFilter = 'all';
let boundFeed = null;
let backButton = null;

function isHome(page) {
  return page?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED';
}

function getFeed(page) {
  return page?.querySelector('.feed-list') || null;
}

function dispatchHomeFilter(page, filter) {
  window.dispatchEvent(new CustomEvent('wolvex:home-filter', {
    detail: { page, filter }
  }));
}

function goHome() {
  if (!activePage) return;
  activeFilter = 'all';
  dispatchHomeFilter(activePage, 'all');
  const feed = getFeed(activePage);
  if (feed) {
    feed.scrollTo({ top: 0, behavior: 'smooth' });
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function ensureBackButton(page) {
  const feed = getFeed(page);
  if (!feed) return;

  if (backButton?.isConnected && backButton.closest('.dashboard-center') === page) return;

  backButton?.remove();
  backButton = document.createElement('button');
  backButton.type = 'button';
  backButton.className = 'home-videos-back-button';
  backButton.setAttribute('aria-label', 'Back to Home');
  backButton.innerHTML = '<span class="home-videos-back-icon" aria-hidden="true">←</span><span>HOME</span>';
  backButton.addEventListener('click', goHome);

  feed.parentElement?.insertBefore(backButton, feed);
}

function enhanceComments(page) {
  const videos = [...(page?.querySelectorAll('.feed-list article.post-card[data-home-reel="true"]') || [])];
  videos.forEach((card) => {
    const commentArea = card.querySelector('.explore-comment-area');
    if (!commentArea) return;
    commentArea.classList.add('home-video-comments-enhanced');

    const header = commentArea.querySelector('.explore-comment-box')?.parentElement?.querySelector('.home-video-comments-head');
    if (!header) {
      const head = document.createElement('div');
      head.className = 'home-video-comments-head';
      head.innerHTML = '<span>COMMENTS</span><span class="home-video-comments-head-line"></span>';
      commentArea.prepend(head);
    }

    commentArea.querySelectorAll('.explore-comment-item').forEach((item) => {
      item.classList.add('home-video-comment-item');
    });

    const input = commentArea.querySelector('input');
    if (input) {
      input.classList.add('home-video-comment-input');
      input.placeholder = 'Write something thoughtful…';
    }

    const submit = commentArea.querySelector('button[type="submit"]');
    if (submit) submit.classList.add('home-video-comment-submit');
  });
}

function apply(page, filter) {
  activePage = page;
  activeFilter = filter || 'all';
  if (!isHome(page)) return;
  if (activeFilter === 'videos') {
    ensureBackButton(page);
    enhanceComments(page);
  } else {
    backButton?.remove();
    backButton = null;
  }
}

window.addEventListener('wolvex:home-filter', (event) => {
  const page = event.detail?.page;
  if (!page || !isHome(page)) return;
  apply(page, event.detail?.filter || 'all');
});

function boot() {
  const page = [...document.querySelectorAll('.dashboard-center')].find(isHome);
  if (!page) return;
  activePage = page;
  activeFilter = page.dataset.homeFilter || 'all';
  apply(page, activeFilter);
}

document.addEventListener('DOMContentLoaded', boot);
window.addEventListener('load', boot);
