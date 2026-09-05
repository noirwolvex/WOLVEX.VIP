/* ==========================================================================
   WOLVEX CREATIVITY — ROUTE CONTROLLER (#/creativity)
   --------------------------------------------------------------------------
   The three sheets are imported, not injected as runtime <link href="/src/…">.
   Those source paths do not exist in a build, so the page previously shipped
   completely unstyled; importing them puts all three in the bundle in order.

   Motion policy (see creativity-motion.css): enter animations only touch
   opacity / translate / scale / filter, `transform` is reserved for pointer
   payoffs, and every pointer effect is a custom property written from one
   rAF-batched handler.
   ========================================================================== */
import './creativity-motion.css';
import './creativity-page.css';
import './creativity-artdirection.css';
import { supabase } from './lib/supabase';

const ROUTE_RE = /^#\/creativity(?:\/)?$/;
const TONES = ['gold', 'blue', 'mono', 'ice', 'amber', 'white'];
const CATEGORIES = ['ART DIRECTION', 'PHOTOGRAPHY', 'DIGITAL ART', 'EXPERIMENTAL', '3D / MOTION', 'DESIGN'];
const BROWSE_CATEGORIES = [
    'Animals', 'Art', 'ANIME', 'LANDSCAPE', 'Palestine', 'HOT', 'SEXES', 'OCEANS', 'GIRLS FASHION', 'Beauty', 'SOPRTS', 'CARS', 'VIDEO GAMES', 'MOVIES', 'TV SHOW', 'BAHRAIN', 'couple', 'SAD', 'HAPPY', 'Design', 'Diy And Crafts', 'Food And Drink', 'Home Decor', 'Mens Fashion', 'Quotes', 'Tattoos', 'Travel', 'Weddings', 'Womens Fashion'
];
const FILTERS = [
    { id: 'all', label: 'ALL WORK' },
    { id: 'featured', label: 'FEATURED' },
    { id: 'photography', label: 'PHOTOGRAPHY' },
    { id: 'digital', label: 'DIGITAL' }
];
const TICKER = ['ORIGINALS ONLY', 'ART DIRECTION', 'PHOTOGRAPHY', 'DIGITAL ART', 'EXPERIMENTAL', '3D / MOTION', 'DESIGN', 'VISUAL CULTURE', 'WOLVEX CREATORS'];

let root = null;
let io = null;
let posts = [];
let activeFilter = 'all';
let activeCategory = '';
let onResize = null;
let pointerRaf = 0;
let scrollRaf = 0;

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function esc(v = '') { return String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

const ICONS = {
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',
    spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.6 6.1L20 11l-6.4 1.9L12 21l-1.6-8.1L4 11l6.4-1.9L12 3Z"/></svg>',
    frame: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4zM4 15l4.5-4.5L14 16M15 9.5h.01"/></svg>'
};
function icon(name) { return ICONS[name] || ''; }

function fmtDate(v) {
    if (!v) return '—';
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: '2-digit' });
}

/* --- Data ---------------------------------------------------------------- */
function normalizePost(p, i) {
    const prof = p.profiles || {};
    return {
        id: p.id,
        title: String(p.content || '').split('\n')[0].trim().slice(0, 90) || 'Untitled work',
        author: prof.display_name || prof.username || 'WOLVEX creator',
        tag: p.category || CATEGORIES[i % CATEGORIES.length],
        tone: TONES[i % TONES.length],
        image: p.media_type === 'image' ? (p.media_url || '') : '',
        featured: !!p.is_creativity_featured,
        created: p.created_at
    };
}

async function getPosts() {
    const { data, error } = await supabase
        .from('posts')
        .select('id,author_id,content,media_url,media_type,created_at,category,is_creativity_featured,profiles!posts_author_id_fkey(username,display_name)')
        .eq('is_creativity', true)
        .order('is_creativity_featured', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(24);
    if (error) throw error;
    return (data || []).map(normalizePost);
}

function requireAuth() {
    window.dispatchEvent(new CustomEvent('wolvex:auth-required'));
    window.location.hash = '#/home';
}

async function publishWork(form) {
    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    const category = String(fd.get('tag') || '') || CATEGORIES[0];
    const file = fd.get('image');
    if (!title) throw new Error('Give the work a title.');
    if (!(file instanceof File) || !file.size) throw new Error('Choose an image to publish.');
    if (!file.type.startsWith('image/')) throw new Error('That file needs to be an image.');
    if (file.size > 12 * 1024 * 1024) throw new Error('Images must be under 12 MB.');

    const { data: auth } = await supabase.auth.getUser();
    const user = auth && auth.user;
    if (!user) { requireAuth(); return false; }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-60);
    const path = `${user.id}/creativity/${crypto.randomUUID()}-${safeName}`;
    const up = await supabase.storage.from('post-media').upload(path, file, { cacheControl: '3600', upsert: false, contentType: file.type });
    if (up.error) throw up.error;

    const { data: pub } = supabase.storage.from('post-media').getPublicUrl(path);
    const ins = await supabase.from('posts').insert({
        author_id: user.id,
        content: title,
        media_url: (pub && pub.publicUrl) || '',
        media_type: 'image',
        category,
        is_creativity: true
    });
    if (ins.error) {
        await supabase.storage.from('post-media').remove([path]);
        throw ins.error;
    }
    return true;
}

/* --- AnimatedBackground -------------------------------------------------- */
/* Deterministic placement: the same 24 stars every render, so a re-render
   never re-scatters the sky. Delays are staggered off the index only. */
function stars(n = 24) {
    let out = '';
    for (let i = 0; i < n; i++) {
        const top = ((i * 37) % 94) + 3;
        const left = ((i * 61) % 94) + 3;
        const size = i % 7 === 0 ? 3 : 2;
        out += `<span class="cx-star cx-m-twinkle" style="top:${top}%;left:${left}%;width:${size}px;height:${size}px;animation-delay:${(i % 6) * 0.7}s"></span>`;
    }
    return out;
}

function atmosphere() {
    return `<div class="cx-atmos" aria-hidden="true">
    <span class="cx-atmos-aurora cx-m-drift"></span>
    <span class="cx-atmos-grid"></span>
    <span class="cx-atmos-beam"></span>
    <span class="cx-orbit cx-orbit-a cx-m-spin-slow"></span>
    <span class="cx-orbit cx-orbit-b cx-m-spin-rev"></span>
    <span class="cx-noise"></span>
    ${stars()}
  </div>`;
}

/* --- GlassNavigation ----------------------------------------------------- */
function navigation() {
    const tabs = FILTERS.map(f => `<button type="button" data-filter="${f.id}" class="${f.id === activeFilter ? 'active' : ''}" aria-pressed="${f.id === activeFilter ? 'true' : 'false'}">${esc(f.label)}</button>`).join('');
    return `<header class="cx-header" id="cx-header" data-cx-stuck="off">
    <div class="cx-shell">
      <div class="cx-header-bar">
        <button class="cx-brand" type="button" aria-label="Back to WOLVEX home">
          <span class="cx-mark" aria-hidden="true">W</span>
          <span class="cx-brand-copy"><strong>CREATIVITY</strong><small>WOLVEX · VISUAL CULTURE</small></span>
        </button>
        <nav class="cx-nav" id="cx-nav" aria-label="Gallery filters">
          <span class="cx-nav-ind" id="cx-nav-ind" aria-hidden="true"></span>
          ${tabs}
        </nav>
        <div class="cx-header-cta">
          <button class="cx-btn cx-btn-primary cx-add" type="button" data-cx-share data-cx-magnetic aria-label="Share your work">
            <span class="cx-btn-sheen" aria-hidden="true"></span>${icon('plus')}<b>SHARE YOUR WORK</b>
          </button>
        </div>
      </div>
    </div>
  </header>`;
}

/* --- Hero ---------------------------------------------------------------- */
function hero(count) {
    return `<section class="cx-band cx-hero">
    <div class="cx-shell cx-hero-shell">
      <div class="cx-hero-copy">
        <span class="cx-badge cx-badge-gold" data-cx-reveal="slide-up">ORIGINALS ONLY · WOLVEX CREATIVITY</span>
        <h1 class="cx-m-d1" data-cx-reveal="rise">Where the work<br>becomes <em>visible.</em></h1>
        <p class="cx-hero-lead cx-m-d2" data-cx-reveal="blur-up">A room built for original thinking — art direction, photography, digital art and experiments, published by the people who made them. No reposts, no noise, no borrowed credit.</p>
        <div class="cx-hero-cta cx-m-d3" data-cx-reveal="slide-up">
          <button type="button" class="cx-btn cx-btn-lg cx-btn-primary" data-cx-share data-cx-magnetic>
            <span class="cx-btn-sheen" aria-hidden="true"></span>${icon('plus')}<b>SHARE YOUR WORK</b>
          </button>
          <button type="button" class="cx-btn cx-btn-lg cx-btn-ghost" data-cx-goto="cx-gallery" data-cx-magnetic>
            <span class="cx-btn-sheen" aria-hidden="true"></span><b>ENTER THE GALLERY</b>${icon('arrow')}
          </button>
        </div>
        <div class="cx-hero-stats cx-m-d4" data-cx-reveal="fade">
          <div class="cx-stat"><b id="cx-count">${count}</b><span>WORKS IN THE ROOM</span></div>
          <div class="cx-stat"><b>${CATEGORIES.length}</b><span>CREATIVE DISCIPLINES</span></div>
          <div class="cx-stat"><b>100%</b><span>CREATOR OWNED</span></div>
        </div>
      </div>
      <div class="cx-hero-art cx-m-d2" data-cx-reveal="pop" aria-hidden="true">
        <span class="cx-hero-ring cx-hero-ring-1"></span>
        <span class="cx-hero-ring cx-hero-ring-2 cx-m-spin-slow"></span>
        <span class="cx-hero-ring cx-hero-ring-3"></span>
        <span class="cx-hero-sat cx-m-spin"><i></i></span>
        <span class="cx-hero-orb cx-m-breathe"></span>
        <span class="cx-hero-index">01 / ${String(CATEGORIES.length).padStart(2, '0')}</span>
        <div class="cx-hero-core"><em>Creativity</em><span>WOLVEX VISUAL ARCHIVE</span></div>
        <span class="cx-hero-word">CREATE</span>
        <span class="cx-hero-corner tl"></span><span class="cx-hero-corner tr"></span>
        <span class="cx-hero-corner bl"></span><span class="cx-hero-corner br"></span>
      </div>
    </div>
  </section>`;
}

/* --- Ticker (row duplicated twice: cxMTicker travels exactly -50%) -------- */
function ticker() {
    const row = TICKER.map(t => `<span>${esc(t)}</span>`).join('');
    return `<div class="cx-ticker" aria-hidden="true"><div class="cx-ticker-row">${row}${row}</div></div>`;
}

/* --- SectionHeader ------------------------------------------------------- */
/* `title` carries one <em> for the gold display cut, so it is trusted markup
   from this module only — every value that comes from the database is esc()'d
   at the call site instead. */
function sectionHead(label, title, note) {
    return `<div class="cx-head" data-cx-reveal="slide-up">
    <div><span class="cx-label">${esc(label)}</span><h2>${title}</h2></div>
    <p class="cx-head-note">${esc(note)}</p>
  </div>`;
}

/* --- Browse by category -------------------------------------------------- */
function browse() {
    const chips = BROWSE_CATEGORIES.map((c, i) => `<button type="button" class="cx-chip cx-m-d${(i % 8) + 1}" data-category="${esc(c)}" aria-pressed="false" data-cx-reveal="pop" data-cx-spot>
      <span class="cx-chip-mark" aria-hidden="true">${esc((c.trim().charAt(0) || 'W').toUpperCase())}</span>
      <span class="cx-chip-label">${esc(c)}</span>
    </button>`).join('');
    return `<section class="cx-band cx-browse" id="cx-browse">
    <div class="cx-shell">
      ${sectionHead('BROWSE BY CATEGORY', 'Pick a <em>mood.</em>', 'Twenty-nine directions, one visual language. Choose a category to narrow the gallery — press it again to see everything.')}
      <div class="cx-chips" id="cx-chips">${chips}</div>
    </div>
  </section>`;
}

/* --- PremiumCard --------------------------------------------------------- */
function cardVisual(p, i) {
    if (p.image) return `<img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy" decoding="async">`;
    return `<div class="cx-visual cx-${esc(p.tone)}"><span>${String(i + 1).padStart(2, '0')}</span><b>${esc(p.tag)}</b><i></i></div>`;
}

function card(p, i) {
    return `<article class="cx-card cx-m-d${(i % 8) + 1}" data-cx-reveal="rise" data-id="${esc(p.id)}" data-tag="${esc(p.tag)}" data-featured="${p.featured ? 'true' : 'false'}">
    <div class="cx-card-in" data-cx-tilt data-cx-spot>
      <div class="cx-media">
        ${cardVisual(p, i)}
        <span class="cx-veil" aria-hidden="true"></span>
        <span class="cx-spot" aria-hidden="true"></span>
        <span class="cx-card-sheen" aria-hidden="true"></span>
        <div class="cx-card-top">
          <div class="cx-card-tags"><span class="cx-badge">${esc(p.tag)}</span>${p.featured ? '<span class="cx-badge cx-badge-gold">FEATURED</span>' : ''}</div>
          <span class="cx-card-num">${String(i + 1).padStart(2, '0')}</span>
        </div>
        <div class="cx-card-foot">
          <div><h3>${esc(p.title)}</h3><p>${esc(p.author)}</p></div>
          <button type="button" class="cx-card-go" data-cx-open="${esc(p.id)}" aria-label="Open ${esc(p.title)}">${icon('arrow')}</button>
        </div>
      </div>
    </div>
  </article>`;
}

/* --- Grid states --------------------------------------------------------- */
function skeletons(n = 8) {
    return Array.from({ length: n }, () => '<div class="cx-skel" aria-hidden="true"></div>').join('');
}

function emptyPanel(title, note, cta) {
    return `<div class="cx-empty" data-cx-reveal="fade">
    <div class="cx-ico cx-ico-blue" aria-hidden="true">${icon('spark')}</div>
    <h3>${title}</h3>
    <p>${esc(note)}</p>
    <div class="cx-empty-cta">${cta}</div>
  </div>`;
}

const SHARE_CTA = `<button type="button" class="cx-btn cx-btn-primary" data-cx-share><span class="cx-btn-sheen" aria-hidden="true"></span>${ICONS.plus}<b>SHARE YOUR WORK</b></button>`;
const RESET_CTA = `<button type="button" class="cx-btn cx-btn-ghost" data-cx-reset><span class="cx-btn-sheen" aria-hidden="true"></span><b>SHOW ALL WORK</b></button>`;

function cards(list) {
    if (!list.length) return emptyPanel('The room is <em>waiting.</em>', 'No work has been published to Creativity yet. Be the first name on the wall — upload an original piece and it appears here instantly.', SHARE_CTA);
    return list.map(card).join('');
}

function errorPanel() {
    return emptyPanel('The gallery is <em>offline.</em>', 'We could not reach the archive just now. Check your connection and try again — nothing you published has been lost.', `<button type="button" class="cx-btn cx-btn-ghost" data-cx-retry><span class="cx-btn-sheen" aria-hidden="true"></span><b>TRY AGAIN</b></button>`);
}

function gallery(inner) {
    return `<section class="cx-band cx-stage" id="cx-gallery">
    <div class="cx-shell">
      ${sectionHead('THE GALLERY', 'Selected <em>works.</em>', 'Scroll the signal, open a piece, find the person behind it. Every frame here was published by its own creator.')}
      <div class="cx-grid" id="cx-grid">${inner}</div>
    </div>
  </section>`;
}

function footer() {
    return `<footer class="cx-footer">
    <div class="cx-shell">
      <div class="cx-footer-bar">
        <span>WOLVEX · CREATIVITY</span>
        <span class="cx-footer-line" aria-hidden="true"></span>
        <span>ORIGINALS ONLY</span>
      </div>
    </div>
  </footer>`;
}

/* --- Dialogs ------------------------------------------------------------- */
function uploadModal() {
    const options = CATEGORIES.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    return `<dialog class="cx-modal" id="cx-modal" aria-label="Share a new work">
    <button type="button" class="cx-modal-close" aria-label="Close">&times;</button>
    <div class="cx-upload-layout">
      <div class="cx-upload-art" id="cx-upload-preview">
        <div aria-hidden="true">${icon('frame')}</div>
        <span>PREVIEW</span>
      </div>
      <form id="cx-upload-form" novalidate>
        <span class="cx-label">PUBLISH TO CREATIVITY</span>
        <h2>Put your <em>work</em> on the wall.</h2>
        <label>TITLE
          <input name="title" type="text" maxlength="90" placeholder="Name the piece" autocomplete="off" required>
        </label>
        <label>CATEGORY
          <select name="tag">${options}</select>
        </label>
        <label>IMAGE
          <input id="cx-file" name="image" type="file" accept="image/*" required>
        </label>
        <div class="cx-upload-actions">
          <button type="button" class="cx-btn cx-btn-quiet cx-secondary" id="cx-cancel"><b>CANCEL</b></button>
          <button type="submit" class="cx-btn cx-btn-primary cx-primary"><span class="cx-btn-sheen" aria-hidden="true"></span><b>PUBLISH</b>${icon('arrow')}</button>
        </div>
        <p id="cx-upload-error" hidden></p>
      </form>
    </div>
  </dialog>`;
}

function lightbox() {
    return `<dialog class="cx-light" id="cx-light" aria-label="Work detail">
    <button type="button" class="cx-x" data-cx-light-close aria-label="Close">&times;</button>
    <div class="cx-light-in">
      <div class="cx-light-media" id="cx-light-media"></div>
      <div class="cx-light-side">
        <span class="cx-label" id="cx-light-tag">CREATIVE</span>
        <h3 id="cx-light-title"></h3>
        <p id="cx-light-author"></p>
        <div class="cx-light-meta" id="cx-light-meta"></div>
        <button type="button" class="cx-btn cx-btn-ghost" data-cx-light-close><span class="cx-btn-sheen" aria-hidden="true"></span><b>BACK TO GALLERY</b></button>
      </div>
    </div>
  </dialog>`;
}

/* --- Mount / unmount ----------------------------------------------------- */
function mount(gridInner) {
    root = document.createElement('div');
    root.id = 'wolvex-creativity-route';
    root.innerHTML = `<main class="cx-page">
    ${atmosphere()}
    ${navigation()}
    ${hero(0)}
    ${ticker()}
    ${browse()}
    ${gallery(gridInner)}
    ${footer()}
    ${uploadModal()}
    ${lightbox()}
  </main>`;
    document.body.appendChild(root);
    bindRoute();
}

function close() {
    if (io) { io.disconnect(); io = null; }
    if (onResize) { window.removeEventListener('resize', onResize); onResize = null; }
    if (pointerRaf) { cancelAnimationFrame(pointerRaf); pointerRaf = 0; }
    if (scrollRaf) { cancelAnimationFrame(scrollRaf); scrollRaf = 0; }
    if (root) {
        const img = root.querySelector('#cx-upload-preview img');
        if (img) URL.revokeObjectURL(img.src);
        root.remove();
        root = null;
    }
    posts = [];
    activeFilter = 'all';
    activeCategory = '';
    document.body.style.overflow = '';
}

/* --- Wiring -------------------------------------------------------------- */
function bindRoute() {
    const page = root.querySelector('.cx-page');
    const modal = root.querySelector('#cx-modal');
    const light = root.querySelector('#cx-light');
    const form = root.querySelector('#cx-upload-form');
    const file = root.querySelector('#cx-file');

    page.addEventListener('click', onClick);
    form.addEventListener('submit', onSubmit);
    file.addEventListener('change', () => previewFile(file.files && file.files[0]));
    modal.addEventListener('close', resetUpload);
    light.addEventListener('close', () => {
        const media = root && root.querySelector('#cx-light-media');
        if (media) media.innerHTML = '';
    });

    bindScroll(page);
    bindPointer(page);
    bindReveal(page);

    onResize = () => moveIndicator();
    window.addEventListener('resize', onResize, { passive: true });
    requestAnimationFrame(() => requestAnimationFrame(moveIndicator));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveIndicator).catch(() => { });
}

function onClick(e) {
    const t = e.target;
    if (!(t instanceof Element) || !root) return;
    if (t.closest('.cx-brand')) { window.location.hash = '#/home'; return; }
    if (t.closest('[data-cx-share]')) { openUpload(); return; }
    if (t.closest('.cx-modal-close') || t.closest('#cx-cancel')) { root.querySelector('#cx-modal').close(); return; }
    if (t.closest('[data-cx-light-close]') || t.id === 'cx-light') { root.querySelector('#cx-light').close(); return; }
    if (t.closest('[data-cx-reset]')) { resetFilters(); return; }
    if (t.closest('[data-cx-retry]')) { renderRoute(); return; }
    const go = t.closest('[data-cx-goto]');
    if (go) { scrollToId(go.getAttribute('data-cx-goto')); return; }
    const tab = t.closest('.cx-nav button[data-filter]');
    if (tab) { setFilter(tab.getAttribute('data-filter')); return; }
    const chip = t.closest('.cx-chip');
    if (chip) { toggleCategory(chip); return; }
    const opener = t.closest('[data-cx-open]');
    if (opener) { openLight(opener.getAttribute('data-cx-open')); return; }
    const cardEl = t.closest('.cx-card');
    if (cardEl) openLight(cardEl.getAttribute('data-id'));
}

/* --- Filters ------------------------------------------------------------- */
function setFilter(id) {
    activeFilter = id;
    root.querySelectorAll('.cx-nav button[data-filter]').forEach(b => {
        const on = b.getAttribute('data-filter') === id;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    moveIndicator();
    applyFilter();
}

function toggleCategory(chip) {
    const value = chip.getAttribute('data-category') || '';
    const on = activeCategory.toLowerCase() !== value.toLowerCase();
    activeCategory = on ? value : '';
    root.querySelectorAll('.cx-chip').forEach(c => c.setAttribute('aria-pressed', (on && c === chip) ? 'true' : 'false'));
    applyFilter();
    if (on) scrollToId('cx-gallery');
}

function resetFilters() {
    activeCategory = '';
    root.querySelectorAll('.cx-chip').forEach(c => c.setAttribute('aria-pressed', 'false'));
    setFilter('all');
}

function applyFilter() {
    if (!root) return;
    const list = root.querySelectorAll('.cx-card');
    const cat = activeCategory.toLowerCase();
    let shown = 0;
    list.forEach(el => {
        const tag = (el.getAttribute('data-tag') || '').toLowerCase();
        const featured = el.getAttribute('data-featured') === 'true';
        const passTab = activeFilter === 'all'
            || (activeFilter === 'featured' && featured)
            || (activeFilter === 'photography' && tag.includes('photograph'))
            || (activeFilter === 'digital' && (tag.includes('digital') || tag.includes('3d') || tag.includes('motion')));
        const passCat = !cat || tag.includes(cat);
        const show = passTab && passCat;
        el.style.display = show ? '' : 'none';
        if (show) shown++;
    });
    filterEmpty(shown, list.length);
    catchUpReveal();
}

function filterEmpty(shown, total) {
    const grid = root.querySelector('#cx-grid');
    if (!grid) return;
    const existing = grid.querySelector('#cx-filter-empty');
    if (existing) existing.remove();
    if (shown > 0 || total === 0) return;
    const label = activeCategory || (FILTERS.find(f => f.id === activeFilter) || {}).label || 'this filter';
    grid.insertAdjacentHTML('beforeend', emptyPanel(
        `Nothing in <em>${esc(label)}</em> yet.`,
        'No published work matches this selection. Clear it to see the whole gallery, or publish the first piece in this direction.',
        RESET_CTA + SHARE_CTA
    ));
    const el = grid.lastElementChild;
    el.id = 'cx-filter-empty';
    revealNew(el);
}

/* --- Upload -------------------------------------------------------------- */
function showError(msg) {
    const el = root && root.querySelector('#cx-upload-error');
    if (!el) return;
    el.textContent = msg || '';
    el.hidden = !msg;
}

async function openUpload() {
    const modal = root && root.querySelector('#cx-modal');
    if (!modal) return;
    const { data } = await supabase.auth.getSession();
    if (!data || !data.session) { requireAuth(); return; }
    if (!root || !modal.isConnected) return;
    showError('');
    if (!modal.open) modal.showModal();
}

function previewFile(f) {
    const art = root && root.querySelector('#cx-upload-preview');
    if (!art) return;
    const old = art.querySelector('img');
    if (old) { URL.revokeObjectURL(old.src); old.remove(); }
    if (!f || !String(f.type || '').startsWith('image/')) return;
    const img = document.createElement('img');
    img.alt = 'Selected image preview';
    img.src = URL.createObjectURL(f);
    art.insertBefore(img, art.firstChild);
}

function resetUpload() {
    const form = root && root.querySelector('#cx-upload-form');
    if (form) form.reset();
    previewFile(null);
    showError('');
}

async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const submit = form.querySelector('button[type="submit"]');
    const label = submit && submit.querySelector('b');
    const wording = label ? label.textContent : '';
    showError('');
    if (submit) submit.disabled = true;
    if (label) label.textContent = 'PUBLISHING…';
    try {
        if (await publishWork(form)) modalCloseAndRefresh();
    } catch (err) {
        showError((err && err.message) || 'That did not go through. Try again.');
    } finally {
        if (submit && submit.isConnected) submit.disabled = false;
        if (label && label.isConnected) label.textContent = wording;
    }
}

function modalCloseAndRefresh() {
    const modal = root && root.querySelector('#cx-modal');
    if (modal && modal.open) modal.close();
    refresh();
    scrollToId('cx-gallery');
}

/* --- Lightbox ------------------------------------------------------------- */
function openLight(id) {
    if (!root || !id) return;
    const i = posts.findIndex(p => String(p.id) === String(id));
    if (i < 0) return;
    const p = posts[i];
    const dlg = root.querySelector('#cx-light');
    const media = root.querySelector('#cx-light-media');
    if (!dlg || !media) return;
    media.innerHTML = p.image
        ? `<img src="${esc(p.image)}" alt="${esc(p.title)}">`
        : `<div class="cx-visual cx-${esc(p.tone)}"><span>${String(i + 1).padStart(2, '0')}</span><b>${esc(p.tag)}</b><i></i></div>`;
    root.querySelector('#cx-light-tag').textContent = p.tag;
    root.querySelector('#cx-light-title').textContent = p.title;
    root.querySelector('#cx-light-author').textContent = `Published by ${p.author}.`;
    root.querySelector('#cx-light-meta').innerHTML = [
        ['CATEGORY', p.tag],
        ['CREATOR', p.author],
        ['PUBLISHED', fmtDate(p.created)],
        ['STATUS', p.featured ? 'FEATURED' : 'IN GALLERY']
    ].map(([k, v]) => `<div><em>${esc(k)}</em><b>${esc(v)}</b></div>`).join('');
    if (!dlg.open) dlg.showModal();
}

/* --- Scrolling ----------------------------------------------------------- */
function scrollToId(id) {
    if (!root || !id) return;
    const page = root.querySelector('.cx-page');
    const el = root.querySelector('#' + id);
    if (!page || !el) return;
    const head = root.querySelector('#cx-header');
    const off = (head ? head.getBoundingClientRect().height : 76) + 12;
    const top = el.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop - off;
    page.scrollTo({ top: Math.max(top, 0), behavior: reduced() ? 'auto' : 'smooth' });
}

function bindScroll(page) {
    const head = root.querySelector('#cx-header');
    const tick = () => {
        scrollRaf = 0;
        if (!root) return;
        const y = page.scrollTop;
        if (head) head.setAttribute('data-cx-stuck', y > 14 ? 'on' : 'off');
        if (reduced()) root.style.removeProperty('--cx-par');
        else root.style.setProperty('--cx-par', `${Math.min(y * 0.12, 140).toFixed(1)}px`);
        catchUpReveal();
    };
    page.addEventListener('scroll', () => {
        if (!scrollRaf) scrollRaf = requestAnimationFrame(tick);
    }, { passive: true });
    tick();
}

/* --- GlassNavigation indicator ------------------------------------------- */
function moveIndicator() {
    if (!root) return;
    const nav = root.querySelector('#cx-nav');
    const ind = root.querySelector('#cx-nav-ind');
    const on = nav && nav.querySelector('button.active');
    if (!nav || !ind || !on) return;
    if (getComputedStyle(ind).display === 'none') { ind.removeAttribute('data-cx-ready'); return; }
    const nr = nav.getBoundingClientRect();
    const br = on.getBoundingClientRect();
    ind.style.setProperty('--cx-ind-w', `${br.width.toFixed(1)}px`);
    ind.style.setProperty('--cx-ind-x', `${(br.left - nr.left - 5).toFixed(1)}px`);
    ind.setAttribute('data-cx-ready', 'on');
}

/* --- Pointer FX: one rAF-batched handler for the whole page ---------------
   Every effect is a custom property, so the browser only recomputes the two
   composited properties the CSS actually animates. Nothing here writes
   `transform` directly — that stays in the sheet, where :hover can win. */
function clearFx(scope) {
    scope.querySelectorAll('[data-cx-tilt],[data-cx-magnetic],[data-cx-spot]').forEach(el => {
        ['--cx-rx', '--cx-ry', '--cx-mag-x', '--cx-mag-y', '--cx-mx', '--cx-my'].forEach(p => el.style.removeProperty(p));
    });
}

function bindPointer(page) {
    let last = null;
    const flush = () => {
        pointerRaf = 0;
        const e = last;
        last = null;
        if (!e || !root) return;
        if (reduced()) { clearFx(page); return; }
        const t = e.target;
        if (!(t instanceof Element)) return;

        const spot = t.closest('[data-cx-spot]');
        if (spot) {
            const r = spot.getBoundingClientRect();
            spot.style.setProperty('--cx-mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(2)}%`);
            spot.style.setProperty('--cx-my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(2)}%`);
        }
        const tilt = t.closest('[data-cx-tilt]');
        if (tilt) {
            const r = tilt.getBoundingClientRect();
            const px = (e.clientX - r.left) / r.width - 0.5;
            const py = (e.clientY - r.top) / r.height - 0.5;
            tilt.style.setProperty('--cx-ry', `${(px * 7).toFixed(2)}deg`);
            tilt.style.setProperty('--cx-rx', `${(-py * 6).toFixed(2)}deg`);
        }
        const mag = t.closest('[data-cx-magnetic]');
        if (mag) {
            const r = mag.getBoundingClientRect();
            mag.style.setProperty('--cx-mag-x', `${((e.clientX - r.left - r.width / 2) * 0.12).toFixed(2)}px`);
            mag.style.setProperty('--cx-mag-y', `${((e.clientY - r.top - r.height / 2) * 0.16).toFixed(2)}px`);
        }
    };
    page.addEventListener('pointermove', e => {
        if (e.pointerType === 'touch') return;
        last = e;
        if (!pointerRaf) pointerRaf = requestAnimationFrame(flush);
    }, { passive: true });
    page.addEventListener('pointerout', e => {
        const el = e.target instanceof Element ? e.target.closest('[data-cx-tilt],[data-cx-magnetic]') : null;
        if (!el || (e.relatedTarget instanceof Node && el.contains(e.relatedTarget))) return;
        ['--cx-rx', '--cx-ry'].forEach(p => el.style.setProperty(p, '0deg'));
        ['--cx-mag-x', '--cx-mag-y'].forEach(p => el.style.setProperty(p, '0px'));
    }, { passive: true });
}

/* --- Scroll reveal (rooted on .cx-page — the real scroll container) ------- */
function bindReveal(page) {
    const nodes = root.querySelectorAll('[data-cx-reveal]');
    if (!('IntersectionObserver' in window)) {
        nodes.forEach(n => n.classList.add('is-in'));
        return;
    }
    root.setAttribute('data-cx-anim', 'on');
    io = new IntersectionObserver(entries => {
        entries.forEach(en => {
            if (!en.isIntersecting) return;
            en.target.classList.add('is-in');
            if (io) io.unobserve(en.target);
        });
    }, { root: page, rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    nodes.forEach(n => io.observe(n));
}

function revealNew(scope) {
    if (!scope) return;
    const nodes = [];
    if (scope.hasAttribute && scope.hasAttribute('data-cx-reveal')) nodes.push(scope);
    scope.querySelectorAll('[data-cx-reveal]').forEach(n => nodes.push(n));
    nodes.forEach(n => { if (io) io.observe(n); else n.classList.add('is-in'); });
}

/* IntersectionObserver samples once per rendering step, so an element can jump
   from below the viewport to above it — a fast flick, or a filter that shortens
   the page and forces the scroller to clamp — without ever being sampled as
   intersecting. Those would stay at opacity 0 forever, so anything now above
   the fold is marked arrived directly. */
function catchUpReveal() {
    if (!root || !io) return;
    const page = root.querySelector('.cx-page');
    const pending = root.querySelectorAll('[data-cx-reveal]:not(.is-in)');
    if (!page || !pending.length) return;
    const edge = page.getBoundingClientRect().top;
    pending.forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.height && r.top < edge) {
            el.classList.add('is-in');
            io.unobserve(el);
        }
    });
}

/* --- Route --------------------------------------------------------------- */
let renderToken = 0;

function hydrate(list) {
    posts = Array.isArray(list) ? list : [];
    const count = root.querySelector('#cx-count');
    if (count) count.textContent = String(posts.length);
    const grid = root.querySelector('#cx-grid');
    if (!grid) return;
    grid.innerHTML = cards(posts);
    revealNew(grid);
    applyFilter();
}

function failGrid() {
    posts = [];
    const grid = root && root.querySelector('#cx-grid');
    if (!grid) return;
    grid.innerHTML = errorPanel();
    revealNew(grid);
}

async function refresh() {
    try {
        const list = await getPosts();
        if (root) hydrate(list);
    } catch (err) {
        console.warn('[creativity] could not refresh the gallery', err);
    }
}

async function renderRoute() {
    close();
    mount(skeletons());
    const token = ++renderToken;
    try {
        const list = await getPosts();
        if (token !== renderToken || !root || !ROUTE_RE.test(window.location.hash)) return;
        hydrate(list);
    } catch (err) {
        if (token !== renderToken || !root) return;
        console.warn('[creativity] gallery failed to load', err);
        failGrid();
    }
}

function sync() {
    if (ROUTE_RE.test(window.location.hash)) {
        if (!root) renderRoute();
    } else {
        close();
    }
}

window.addEventListener('hashchange', sync);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync, { once: true });
else sync();
