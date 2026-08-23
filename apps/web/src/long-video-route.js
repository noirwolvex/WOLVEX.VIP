import { supabase } from './lib/supabase';

const ROUTE = '#/long-video';
let page = null;
let style = null;
let user = null;
let renderToken = 0;

function esc(value = '') {
  return String(value).replace(/[&<>\"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '\"':'&quot;', "'":'&#39;' }[c]));
}
function isRoute() { return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}?`); }
function loadCss() {
  if (style) return;
  style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = '/src/long-video-page.css';
  document.head.appendChild(style);
}

async function getUser() {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  return session?.user || null;
}

async function getVideos() {
  const { data, error } = await supabase
    .from('posts')
    .select('id,author_id,content,media_url,media_type,created_at,like_count,comment_count,share_count')
    .eq('media_type', 'video')
    .order('created_at', { ascending: false })
    .limit(30);
  if (error) throw error;
  return data || [];
}

async function getLikes(ids) {
  if (!user || !ids.length) return new Set();
  const { data, error } = await supabase
    .from('post_likes')
    .select('post_id')
    .eq('user_id', user.id)
    .in('post_id', ids);
  if (error) throw error;
  return new Set((data || []).map((row) => row.post_id));
}

async function getComments(postId) {
  const { data, error } = await supabase
    .from('post_comments')
    .select('id,post_id,author_id,content,created_at')
    .eq('post_id', postId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data || [];
}

async function refresh() {
  if (!page || !user) return;
  const token = ++renderToken;
  const [videos, liked] = await Promise.all([getVideos(), getLikes((await getVideos()).map((v) => v.id))]);
  if (token !== renderToken || !page) return;
  page.querySelector('.lv-grid').innerHTML = videos.length
    ? videos.map((video, index) => cardTemplate(video, index, liked.has(video.id))).join('')
    : '<div class="lv-empty"><span>NO LONG VIDEOS YET</span><small>Upload the first one and start the archive.</small></div>';
  bindVideoInteractions();
}

function cardTemplate(video, index, liked) {
  return `<article class="lv-card" data-post-id="${esc(video.id)}">
    <div class="lv-frame">
      <video class="lv-video" src="${esc(video.media_url)}" controls playsinline preload="metadata"></video>
      <div class="lv-frame-glow" aria-hidden="true"></div>
      <div class="lv-frame-corner lv-frame-corner-a" aria-hidden="true"></div>
      <div class="lv-frame-corner lv-frame-corner-b" aria-hidden="true"></div>
    </div>
    <div class="lv-actions">
      <button class="lv-action${liked ? ' is-liked' : ''}" data-action="like" type="button" aria-pressed="${liked}"><span>♡</span><b>${Number(video.like_count || 0)}</b></button>
      <button class="lv-action" data-action="comment" type="button"><span>◌</span><b>${Number(video.comment_count || 0)}</b></button>
      <span class="lv-signal">LONG FORM · 16:9</span>
    </div>
    <div class="lv-comments" hidden></div>
  </article>`;
}

async function toggleLike(postId, button, card) {
  if (!user) return;
  const liked = button.classList.contains('is-liked');
  button.disabled = true;
  try {
    if (liked) {
      const { error } = await supabase.from('post_likes').delete().eq('post_id', postId).eq('user_id', user.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from('post_likes').insert({ post_id: postId, user_id: user.id });
      if (error) throw error;
    }
    const count = button.querySelector('b');
    count.textContent = String(Math.max(0, Number(count.textContent || 0) + (liked ? -1 : 1)));
    button.classList.toggle('is-liked', !liked);
    button.setAttribute('aria-pressed', String(!liked));
  } catch (error) {
    button.title = error?.message || 'Unable to update like.';
  } finally {
    button.disabled = false;
    card?.classList.remove('is-busy');
  }
}

async function toggleComments(postId, button, card) {
  const panel = card.querySelector('.lv-comments');
  if (!panel.hidden) { panel.hidden = true; return; }
  panel.hidden = false;
  panel.innerHTML = '<div class="lv-comments-loading">Loading comments…</div>';
  try {
    const comments = await getComments(postId);
    panel.innerHTML = `${comments.length ? comments.map((comment) => `<div class="lv-comment"><div class="lv-comment-dot"></div><p>${esc(comment.content)}</p></div>`).join('') : '<div class="lv-comments-empty">No comments yet.</div>'}<form class="lv-comment-form"><input maxlength="500" placeholder="Write a comment…" required><button type="submit">POST</button></form>`;
    const form = panel.querySelector('form');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const input = form.querySelector('input');
      const text = input.value.trim();
      if (!text || !user) return;
      const submit = form.querySelector('button');
      submit.disabled = true;
      const { error } = await supabase.from('post_comments').insert({ post_id: postId, author_id: user.id, content: text });
      if (!error) {
        const count = card.querySelector('[data-action="comment"] b');
        count.textContent = String(Number(count.textContent || 0) + 1);
        input.value = '';
        await toggleComments(postId, button, card);
        panel.hidden = false;
      }
      submit.disabled = false;
    });
  } catch (error) {
    panel.innerHTML = `<div class="lv-comments-empty">${esc(error?.message || 'Unable to load comments.')}</div>`;
  }
}

function bindVideoInteractions() {
  page.querySelectorAll('.lv-card').forEach((card) => {
    const postId = card.dataset.postId;
    card.querySelector('[data-action="like"]').addEventListener('click', (event) => toggleLike(postId, event.currentTarget, card));
    card.querySelector('[data-action="comment"]').addEventListener('click', (event) => toggleComments(postId, event.currentTarget, card));
  });
}

function bindUpload() {
  const input = page.querySelector('.lv-upload-input');
  const button = page.querySelector('.lv-upload-button');
  const status = page.querySelector('.lv-upload-status');
  button.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file || !user) return;
    if (!file.type.startsWith('video/')) { status.textContent = 'Choose a video file.'; return; }
    if (file.size > 1024 * 1024 * 1024) { status.textContent = 'Video must be 1GB or smaller.'; return; }
    button.disabled = true;
    status.textContent = 'UPLOADING…';
    try {
      const ext = file.name.split('.').pop() || 'mp4';
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('post-media').upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      const url = supabase.storage.from('post-media').getPublicUrl(path).data.publicUrl;
      const { error: insertError } = await supabase.from('posts').insert({ author_id: user.id, content: '', media_url: url, media_type: 'video' });
      if (insertError) throw insertError;
      input.value = '';
      status.textContent = 'UPLOADED';
      await refresh();
      setTimeout(() => { if (page?.querySelector('.lv-upload-status')) page.querySelector('.lv-upload-status').textContent = 'READY'; }, 1400);
    } catch (error) {
      status.textContent = error?.message || 'Upload failed.';
    } finally {
      button.disabled = false;
    }
  });
}

async function render() {
  if (!isRoute()) {
    page?.remove();
    page = null;
    document.documentElement.style.overflow = '';
    return;
  }
  loadCss();
  user = await getUser();
  if (!user) { location.hash = '#/home'; return; }
  page?.remove();
  page = document.createElement('main');
  page.id = 'wolvex-long-video-page';
  document.documentElement.style.overflow = 'hidden';
  page.innerHTML = `<div class="lv-shell"><header class="lv-top"><div class="lv-brand">WOLVEX / LONG VIDEO</div><button class="lv-back" type="button">← BACK</button></header><section class="lv-hero"><div class="lv-orbit" aria-hidden="true"></div><div class="lv-kicker">NOIR / LONG FORM</div><h1>LONG <span>VIDEO</span></h1><div class="lv-actions-row"><div class="lv-upload-card"><input class="lv-upload-input" type="file" accept="video/*" hidden><button class="lv-upload-button" type="button"><span class="lv-upload-plus">＋</span><strong>UPLOAD LONG VIDEO</strong><small>16:9 · up to 1GB</small></button><div class="lv-upload-status">READY</div></div></div></section><section class="lv-grid"></section></div>`;
  document.body.appendChild(page);
  page.querySelector('.lv-back').onclick = () => { location.hash = '#/home'; };
  bindUpload();
  try { await refresh(); } catch (error) { page.querySelector('.lv-grid').innerHTML = `<div class="lv-empty"><span>UNABLE TO LOAD</span><small>${esc(error?.message || 'Please refresh and try again.')}</small></div>`; }
}

window.addEventListener('hashchange', () => { void render(); });
window.addEventListener('pageshow', () => { void render(); });
document.addEventListener('DOMContentLoaded', () => { void render(); }, { once:true });
void render();
