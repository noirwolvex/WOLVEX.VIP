let boundPage = null;
let boundFilter = 'all';

function isHome(page) {
  return page?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED';
}

function ensureBackButton(page) {
  if (!page || !isHome(page)) return;
  if (page.querySelector('[data-home-videos-back]')) return;
  const feed = page.querySelector('.feed-list');
  if (!feed) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'home-videos-back';
  button.dataset.homeVideosBack = 'true';
  button.setAttribute('aria-label', 'Back to Home');
  button.innerHTML = '<span class="home-videos-back-icon">←</span><span>HOME</span>';
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    window.dispatchEvent(new CustomEvent('wolvex:home-filter', { detail: { page, filter: 'all' } }));
    feed.scrollTo({ top: 0, behavior: 'smooth' });
  });
  page.appendChild(button);
}

function decorateComments(page) {
  if (!page || boundFilter !== 'videos') return;
  page.querySelectorAll('.feed-list article.post-card').forEach((card) => {
    const row = card.querySelector('.explore-interaction-row');
    const commentButton = row?.querySelector('button[aria-expanded]');
    const area = card.querySelector('.explore-comment-area');
    if (!commentButton || !area) return;

    commentButton.dataset.videoCommentToggle = 'true';
    area.classList.toggle('video-comments-open', commentButton.getAttribute('aria-expanded') === 'true');

    if (!commentButton.dataset.videoCommentBound) {
      commentButton.dataset.videoCommentBound = 'true';
      commentButton.addEventListener('click', () => {
        requestAnimationFrame(() => {
          area.classList.toggle('video-comments-open', commentButton.getAttribute('aria-expanded') === 'true');
        });
      });
    }
  });
}

function sync(page, filter) {
  boundPage = page;
  boundFilter = filter || 'all';
  ensureBackButton(page);
  decorateComments(page);
}

window.addEventListener('wolvex:home-filter', (event) => {
  const page = event.detail?.page;
  if (!page || !isHome(page)) return;
  sync(page, event.detail?.filter || 'all');
  if ((event.detail?.filter || 'all') !== 'videos') {
    page.querySelector('[data-home-videos-back]')?.classList.remove('is-visible');
  } else {
    page.querySelector('[data-home-videos-back]')?.classList.add('is-visible');
    decorateComments(page);
  }
});

document.addEventListener('click', (event) => {
  if (boundFilter !== 'videos' || !boundPage) return;
  const openArea = event.target.closest('.explore-comment-area.video-comments-open');
  const toggle = event.target.closest('[data-video-comment-toggle]');
  if (openArea || toggle) return;
  boundPage.querySelectorAll('.explore-comment-area.video-comments-open').forEach((area) => area.classList.remove('video-comments-open'));
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || boundFilter !== 'videos' || !boundPage) return;
  boundPage.querySelectorAll('.explore-comment-area.video-comments-open').forEach((area) => area.classList.remove('video-comments-open'));
});

new MutationObserver(() => {
  if (boundPage && boundFilter === 'videos') {
    ensureBackButton(boundPage);
    decorateComments(boundPage);
  }
}).observe(document.body, { childList: true, subtree: true });
