import { supabase } from './lib/supabase';

const GLOBAL = 'home-save-marker';
const SESSION_REFRESH_WINDOW_MS = 60_000;
const AUTH_RETRY_LIMIT = 1;

let page = null;
let userId = null;
let savedIds = new Set();
let syncing = false;
let initStarted = false;
let authSubscription = null;
let authReady = Promise.resolve();
let authGeneration = 0;

function isHome(candidate) {
  return candidate?.querySelector('.dashboard-kicker')?.textContent?.trim() === 'HOME / PERSONAL FEED';
}

function setCurrentUser(user) {
  const nextId = user?.id || null;
  if (nextId !== userId) {
    userId = nextId;
    savedIds = new Set();
  }
  return user || null;
}

function emitAuthError(error) {
  window.dispatchEvent(new CustomEvent('wolvex:auth-error', {
    detail: { error, source: 'home-saved' },
  }));
}

function isAuthError(error) {
  if (!error) return false;
  const status = Number(error.status ?? error.statusCode ?? 0);
  const code = String(error.code ?? '').toUpperCase();
  const message = String(error.message ?? error.error_description ?? '').toLowerCase();
  return status === 401 || code === 'PGRST301' || message.includes('jwt') || message.includes('token is expired') || message.includes('invalid jwt') || message.includes('session expired');
}

async function refreshAuth(force = false) {
  authReady = authReady.catch(() => undefined).then(async () => {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;

    let session = sessionData.session || null;
    const expiresSoon = session?.expires_at
      ? (session.expires_at * 1000 - Date.now()) <= SESSION_REFRESH_WINDOW_MS
      : true;

    if (!session || force || expiresSoon) {
      const refreshed = await supabase.auth.refreshSession();
      if (refreshed.error) throw refreshed.error;
      session = refreshed.data.session || null;
    }

    const user = session?.user || null;
    setCurrentUser(user);
    return { session, user };
  });

  try {
    return await authReady;
  } catch (error) {
    setCurrentUser(null);
    throw error;
  }
}

async function requireUser(forceRefresh = false) {
  const { session, user } = await refreshAuth(forceRefresh);
  if (!session || !user?.id) {
    const error = new Error('Your session expired. Please sign in again.');
    emitAuthError(error);
    throw error;
  }
  return user;
}

async function withAuthRetry(operation) {
  let lastError = null;

  for (let attempt = 0; attempt <= AUTH_RETRY_LIMIT; attempt += 1) {
    try {
      await requireUser(attempt > 0);
      const result = await operation(userId);
      if (result?.error) throw result.error;
      return result;
    } catch (error) {
      lastError = error;
      if (!isAuthError(error) || attempt >= AUTH_RETRY_LIMIT) break;
    }
  }

  if (isAuthError(lastError)) emitAuthError(lastError);
  throw lastError;
}

async function loadSavedIds() {
  if (!userId) return;

  const result = await withAuthRetry((currentUserId) =>
    supabase.from('saved_posts').select('post_id').eq('user_id', currentUserId)
  );

  savedIds = new Set((result.data || []).map((row) => row.post_id));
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
  if (!postId || syncing) return;
  syncing = true;
  button.disabled = true;

  try {
    await withAuthRetry(async (currentUserId) => {
      if (savedIds.has(postId)) {
        const { error } = await supabase
          .from('saved_posts')
          .delete()
          .eq('user_id', currentUserId)
          .eq('post_id', postId);
        if (error) throw error;
        savedIds.delete(postId);
        return { data: true, error: null };
      }

      const { error } = await supabase
        .from('saved_posts')
        .insert({ user_id: currentUserId, post_id: postId });
      if (error) throw error;
      savedIds.add(postId);
      return { data: true, error: null };
    });

    updateButton(button, postId);

    if (page?.dataset.homeFilter === 'saved') {
      const card = button.closest('article.post-card');
      if (card) card.style.display = savedIds.has(postId) ? '' : 'none';
    }
  } catch (error) {
    if (isAuthError(error)) {
      button.title = 'Your session expired. Please sign in again.';
    } else {
      button.title = 'Unable to update saved post. Try again.';
    }
    throw error;
  } finally {
    syncing = false;
    button.disabled = false;
    updateButton(button, postId);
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
    button.addEventListener('click', () => {
      void toggleSaved(post.id, button).catch(() => {});
    });
    row.appendChild(button);
    updateButton(button, post.id);
  });
}

export async function applySavedFilter(targetPage, filter) {
  if (!targetPage) return;
  targetPage.dataset.homeFilter = filter;

  if (filter !== 'saved') {
    [...targetPage.querySelectorAll('.feed-list article.post-card')].forEach((card) => { card.style.display = ''; });
    return;
  }

  try {
    await requireUser();
    await loadSavedIds();
    await decorateCards();
  } catch (error) {
    if (isAuthError(error)) emitAuthError(error);
    return;
  }

  const cards = [...targetPage.querySelectorAll('.feed-list article.post-card')];
  cards.forEach((card) => {
    const button = card.querySelector(`.${GLOBAL}`);
    card.style.display = button && savedIds.has(button.dataset.postId) ? '' : 'none';
  });
}

window.addEventListener('wolvex:home-filter', (event) => {
  if (!page || event.detail?.page !== page) return;
  if (event.detail.filter === 'saved') void applySavedFilter(page, 'saved');
});

function subscribeToAuth() {
  if (authSubscription) authSubscription.unsubscribe();

  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    const generation = ++authGeneration;
    setCurrentUser(session?.user || null);

    if (!session?.user) return;

    // Let Supabase finish writing the refreshed session before protected queries.
    queueMicrotask(() => {
      if (generation !== authGeneration || !page) return;
      void (async () => {
        try {
          await refreshAuth(false);
          await loadSavedIds();
          await decorateCards();
        } catch (error) {
          if (isAuthError(error)) emitAuthError(error);
        }
      })();
    });
  });

  authSubscription = data.subscription;
}

async function init() {
  if (initStarted) return;
  initStarted = true;
  subscribeToAuth();

  const find = async () => {
    const candidate = [...document.querySelectorAll('.dashboard-center')].find(isHome);
    if (!candidate) return;

    if (candidate !== page) {
      page = candidate;
      try {
        await requireUser();
        await loadSavedIds();
      } catch (error) {
        if (isAuthError(error)) emitAuthError(error);
        return;
      }
    }

    await decorateCards();
  };

  await find();
  [100, 300, 800, 1500].forEach((delay) => setTimeout(() => { void find(); }, delay));

  window.addEventListener('pageshow', () => { void find(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void find();
  });
}

document.addEventListener('DOMContentLoaded', () => { void init(); }, { once: true });
void init();
