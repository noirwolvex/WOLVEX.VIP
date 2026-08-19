import { supabase } from './lib/supabase';

const GLOBAL = 'home-save-marker';

let page = null;
let userId = null;
let savedIds = new Set();
let syncing = false;

function isHome(candidate) {
  return candidate?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED';
}

async function getUser() {
  const { data } = await supabase.auth.getUser();
  return data.user || null;
}

async function loadSavedIds() {
  if (!userId) return;
  const { data, error } = await supabase.from('saved_posts').select('post_id').eq('user_id', userId);
  if (!error) savedIds = new Set((data || []).map((row) => row.post_id));
}

async function mapCardsToPosts(cards) {
  if (!cards.length) return [];
  const { data, error } = await supabase
    .from('posts')
    .select('id,created_at,author_id,content,media_url,media_type')
    .order('created_at', { ascending: false })
    .limit(Math.max(30, cards.length));
  if (error) return [];
  return data || [];
}

function updateButton(button, postId) {
  const active = savedIds.has(postId);
  button.dataset.saved = active ? 'true' : 'false';
  button.setAttribute('aria-pressed', String(active));
  button.textContent = active ? '★' : '☆';
  button.title = active ? 'Remove from saved' : 'Save post';
}

async function toggleSaved(postId, button) {
  if (!userId || !postId || syncing) return;
  syncing = true;
  button.disabled = true;
  try {
    if (savedIds.has(postId)) {
      const { error } = await supabase.from('saved_posts').delete().eq('user_id', userId).eq('post_id', postId);
      if (error) throw error;
      savedIds.delete(postId);
    } else {
      const { error } = await supabase.from('saved_posts').insert({ user_id: userId, post_id: postId });
      if (error) throw error;
      savedIds.add(postId);
    }
    updateButton(button, postId);
    if (page?.dataset.homeFilter === 'saved') {
      const card = button.closest('article.post-card');
      if (card) card.style.display = savedIds.has(postId) ? '' : 'none';
    }
  } finally {
    syncing = false;
    button.disabled = false;
  }
}

async function decorateCards() {
  if (!page || !userId) return;
  const cards = [...page.querySelectorAll('.feed-list article.post-card')];
  const posts = await mapCardsToPosts(cards);
  cards.forEach((card, index) => {
    if (card.querySelector(`.${GLOBAL}`)) return;
    const post = posts[index];
    if (!post) return;
    const row = card.querySelector('.explore-interaction-row');
    if (!row) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `explore-interaction-button ${GLOBAL}`;
    button.dataset.postId = post.id;
    button.addEventListener('click', () => toggleSaved(post.id, button));
    row.appendChild(button);
    updateButton(button, post.id);
  });
}

export async function applySavedFilter(targetPage, filter) {
  if (!targetPage || !userId) return;
  targetPage.dataset.homeFilter = filter;
  if (filter !== 'saved') return;
  await loadSavedIds();
  await decorateCards();
  const cards = [...targetPage.querySelectorAll('.feed-list article.post-card')];
  cards.forEach((card) => {
    const button = card.querySelector(`.${GLOBAL}`);
    card.style.display = button && savedIds.has(button.dataset.postId) ? '' : 'none';
  });
}

async function resetFilter(targetPage) {
  if (!targetPage) return;
  targetPage.dataset.homeFilter = 'all';
  const cards = [...targetPage.querySelectorAll('.feed-list article.post-card')];
  cards.forEach((card) => { card.style.display = ''; });
  await decorateCards();
}

window.addEventListener('wolvex:home-filter', async (event) => {
  if (!page || event.detail?.page !== page) return;
  if (event.detail.filter === 'saved') await applySavedFilter(page, 'saved');
  else await resetFilter(page);
});

async function sync() {
  const candidate = [...document.querySelectorAll('.dashboard-center')].find(isHome);
  if (!candidate) {
    page = null;
    return;
  }
  if (candidate !== page) {
    page = candidate;
    const user = await getUser();
    userId = user?.id || null;
    await loadSavedIds();
  }
  await decorateCards();
}

new MutationObserver(() => { sync(); }).observe(document.body, { childList: true, subtree: true });
sync();
