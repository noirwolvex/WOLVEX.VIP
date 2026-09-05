/* ==========================================================================
   WOLVEX PROFILE — ROUTE CONTROLLER (#/profile · #/profile/<username>)
   --------------------------------------------------------------------------
   The three sheets are imported, not injected as a runtime <link href="/src/…">.
   Those source paths do not exist in a build, so this page previously shipped
   completely unstyled in production; importing them puts all three into the
   bundle, in cascade order.

   Motion policy (see profile-motion.css): enter animations only ever touch
   opacity / translate / scale / filter, `transform` is reserved for pointer
   payoffs, and every pointer effect is a custom property written from one
   rAF-batched handler — never a style.transform assignment per frame.

   Data contract is unchanged from the previous version: same Supabase
   queries, same tab filters, same editor payload, same not-found / error /
   back / share behaviour. Only the presentation and the motion are new.
   ========================================================================== */
import './profile-motion.css';
import './profile-page.css';
import './profile-artdirection.css';
import { supabase } from './lib/supabase';

const PROFILE_ROUTE = '#/profile';
const COLUMNS = 'id,username,display_name,avatar_url,bio';
const FILTERS = [
  { id: 'all', label: 'ALL', icon: 'grid' },
  { id: 'visuals', label: 'VISUALS', icon: 'image' },
  { id: 'motion', label: 'MOTION', icon: 'play' },
  { id: 'post', label: 'POST', icon: 'text' }
];
const SECTIONS = [
  { id: 'wxp-identity', label: 'IDENTITY' },
  { id: 'wxp-archive', label: 'ARCHIVE' }
];

let page = null;          /* the mounted <main> — also the scroll container */
let io = null;
let view = null;          /* last successful getProfileData() result        */
let currentUserId = null;
let activeFilter = 'all';
let renderToken = 0;
let pointerRaf = 0, scrollRaf = 0, onResize = null;

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function esc(v = '') { return String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function isProfile() { return location.hash === PROFILE_ROUTE || location.hash.startsWith(PROFILE_ROUTE + '/'); }
function getRouteUser() { const raw = location.hash.slice(PROFILE_ROUTE.length).replace(/^\//, ''); return raw ? decodeURIComponent(raw).replace(/^@/, '').trim() : null; }
/* --- Icons ----------------------------------------------------------------
   One 24×24 stroked set. profile-page.css already sets fill:none,
   stroke:currentColor and the joins, so the markup carries geometry only. */
const ICONS = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.6L12 4l8 6.6V20H4z"/><path d="M9.5 20v-5.6h5V20"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.5V4m0 0L8.4 7.6M12 4l3.6 3.6"/><path d="M5 13v5.5A1.5 1.5 0 006.5 20h11a1.5 1.5 0 001.5-1.5V13"/></svg>',
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L18 10l-4-4L4 16z"/><path d="M13.6 6.4l4 4"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  grid: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1.6"/><rect x="13" y="4" width="7" height="7" rx="1.6"/><rect x="4" y="13" width="7" height="7" rx="1.6"/><rect x="13" y="13" width="7" height="7" rx="1.6"/></svg>',
  image: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2.4"/><path d="M3.9 16.2l4.3-4.1 3.4 3 2.6-2.4 5.9 5.2"/><circle cx="9" cy="9.2" r="1.4"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6l10 6.4-10 6.4z"/></svg>',
  text: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6.5h14M5 12h9.5M5 17.5h12"/></svg>',
  users: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9.2" cy="8.4" r="3.4"/><path d="M3.6 19.4c.5-3.1 2.9-5.1 5.6-5.1s5.1 2 5.6 5.1"/><path d="M16.4 5.7a3.2 3.2 0 010 5.6M18.3 14.9c1.7.8 2.8 2.4 3.1 4.5"/></svg>',
  userPlus: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="8.4" r="3.4"/><path d="M4 19.4c.5-3.1 2.9-5.1 6-5.1 1.1 0 2.1.2 3 .7"/><path d="M17.5 15v5M15 17.5h5"/></svg>',
  spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.6l1.9 5 5 1.9-5 1.9-1.9 5-1.9-5-5-1.9 5-1.9z"/></svg>',
  pulse: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 12.5h4L9.9 7l3 10 2.3-4.5h5.3"/></svg>',
  layers: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.9l8 4.1-8 4.2-8-4.2z"/><path d="M4 12.4l8 4.2 8-4.2"/><path d="M4 16.6l8 4.2 8-4.2"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.6" width="16" height="14" rx="2.4"/><path d="M4 10.2h16M9 3.6v4M15 3.6v4"/></svg>',
  id: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="2.4"/><circle cx="9" cy="11.4" r="2.2"/><path d="M5.6 16.4c.4-1.6 1.8-2.6 3.4-2.6s3 1 3.4 2.6M15 10h3.4M15 13.4h2.4"/></svg>'
};
function icon(name) { return ICONS[name] || ''; }

/* --- Formatting ---------------------------------------------------------- */
function num(n) {
  const v = Number(n) || 0;
  if (v >= 1e6) return `${(v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace('.0', '')}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace('.0', '')}K`;
  return String(v);
}
function pad2(n) { return String(n).padStart(2, '0'); }
function fmtDate(v) {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  try { return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase(); }
  catch { return d.toISOString().slice(0, 10); }
}
/* --- Data ----------------------------------------------------------------
   Unchanged from the previous controller, down to the ilike/eq fallback order
   and the swallowed follows count. The redesign does not touch the queries. */
async function getProfileData(target = null) {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!session?.user) return null;

  const targetValue = target ? target.replace(/^@/, '').trim() : null;
  let profile = null;

  if (targetValue) {
    const byUsername = await supabase.from('profiles').select(COLUMNS).ilike('username', targetValue).limit(1);
    if (byUsername.error) throw byUsername.error;
    profile = byUsername.data?.[0] || null;

    if (!profile && /^[0-9a-f-]{36}$/i.test(targetValue)) {
      const byId = await supabase.from('profiles').select(COLUMNS).eq('id', targetValue).limit(1);
      if (byId.error) throw byId.error;
      profile = byId.data?.[0] || null;
    }
  } else {
    const own = await supabase.from('profiles').select(COLUMNS).eq('id', session.user.id).limit(1);
    if (own.error) throw own.error;
    profile = own.data?.[0] || null;
  }

  const id = profile?.id || (!targetValue ? session.user.id : null);
  if (!id) return null;

  const postsResult = await supabase.from('posts').select('id,content,media_url,media_type,created_at').eq('author_id', id).order('created_at', { ascending: false }).limit(50);
  if (postsResult.error) throw postsResult.error;

  let followers = 0;
  let following = 0;
  try {
    const [followersResult, followingResult] = await Promise.all([
      supabase.from('follows').select('id', { count: 'exact', head: true }).eq('following_id', id),
      supabase.from('follows').select('id', { count: 'exact', head: true }).eq('follower_id', id)
    ]);
    followers = followersResult.count || 0;
    following = followingResult.count || 0;
  } catch {}

  const safeProfile = profile || {
    id,
    username: session.user.user_metadata?.user_name || session.user.email?.split('@')[0] || 'user',
    display_name: session.user.user_metadata?.name || session.user.user_metadata?.full_name || 'WOLVEX',
    avatar_url: session.user.user_metadata?.avatar_url || '',
    bio: ''
  };

  return { session, isOwner: id === session.user.id, profile: safeProfile, posts: postsResult.data || [], followers, following };
}
/* --- Derived readouts ----------------------------------------------------
   The signal panel is instrumentation, not decoration, so nothing on it is
   invented: every number below is computed from data already fetched, and the
   three components are printed underneath the gauge so the figure is
   auditable rather than mysterious. */
function counts(d) {
  const visuals = d.posts.filter(p => p.media_url && p.media_type !== 'video').length;
  const motion = d.posts.filter(p => p.media_url && p.media_type === 'video').length;
  const text = d.posts.filter(p => !p.media_url).length;
  return { all: d.posts.length, visuals, motion, post: text };
}
function signal(d) {
  const p = d.profile;
  const fields = [p.display_name, p.username, p.avatar_url, p.bio].filter(v => String(v || '').trim()).length;
  const identity = (fields / 4) * 40;                          /* 40 · profile completeness */
  const archive = Math.min(d.posts.length / 24, 1) * 35;       /* 35 · archive depth        */
  const reach = Math.min((d.followers + d.following) / 120, 1) * 25; /* 25 · reach          */
  return { pct: Math.round(identity + archive + reach), fields, identity, archive, reach };
}

/* --- AnimatedBackground · five layers ------------------------------------
   Deterministic star field: same positions every mount, no Math.random, so a
   re-render never reshuffles the sky behind the content. */
function stars(n = 22) {
  let out = '';
  for (let i = 0; i < n; i++) {
    const top = ((i * 37) % 94) + 3;
    const left = ((i * 61) % 94) + 3;
    const size = i % 7 === 0 ? 3 : 2;
    out += `<span class="wxp-star wx-twinkle" style="top:${top}%;left:${left}%;width:${size}px;height:${size}px;animation-delay:${(i % 6) * 0.7}s"></span>`;
  }
  return out;
}
function atmosphere() {
  return `<div class="wxp-atmos" aria-hidden="true">
    <span class="wxp-atmos-aurora wx-drift"></span>
    <span class="wxp-atmos-grid"></span>
    <span class="wxp-atmos-beam wx-beam"></span>
    <span class="wxp-orbit wxp-orbit-a wx-spin-slow"></span>
    <span class="wxp-orbit wxp-orbit-b wx-spin-rev"></span>
    <span class="wxp-stars">${stars()}</span>
    <span class="wxp-noise"></span>
  </div>`;
}

/* --- PremiumButton ------------------------------------------------------- */
function btn(label, { variant = 'ghost', id = '', ico = '', size = '', magnetic = true, attrs = '' } = {}) {
  const cls = ['wxp-btn', `wxp-btn-${variant}`, size ? `wxp-btn-${size}` : ''].filter(Boolean).join(' ');
  return `<button type="button" class="${cls}"${id ? ` id="${id}"` : ''}${magnetic ? ' data-wx-magnetic' : ''}${attrs ? ' ' + attrs : ''}>${ico ? icon(ico) : ''}${label ? `<b>${esc(label)}</b>` : ''}</button>`;
}
/* --- GlassNavigation -----------------------------------------------------
   Every control is addressed by data attribute, never by id: the same action
   appears in both the header and the hero, and two elements cannot share an
   id. One delegated click handler reads them all. */
function navigation(d) {
  const tabs = SECTIONS.map((s, i) => `<button type="button" data-wx-jump="${s.id}" class="${i === 0 ? 'active' : ''}" aria-current="${i === 0 ? 'true' : 'false'}">${esc(s.label)}</button>`).join('');
  const act = [
    btn('', { variant: 'ghost', ico: 'back', size: 'ico', magnetic: false, attrs: 'data-wx-back aria-label="Back to feed"' }),
    btn('SHARE', { variant: 'blue', ico: 'share', attrs: 'data-wx-share' }),
    d.isOwner ? btn('EDIT', { variant: 'gold', ico: 'edit', attrs: 'data-wx-edit' }) : ''
  ].filter(Boolean).join('');
  return `<header class="wxp-header" id="wxp-header" data-wx-stuck="off">
    <div class="wxp-shell">
      <div class="wxp-header-bar">
        <button class="wxp-brand" type="button" data-wx-home aria-label="Back to WOLVEX home">
          <span class="wxp-mark" aria-hidden="true">W</span>
          <span class="wxp-brand-copy"><strong>PROFILE</strong><small>WOLVEX · @${esc(d.profile.username || 'member')}</small></span>
        </button>
        <nav class="wxp-nav" id="wxp-nav" aria-label="Profile sections">
          <span class="wxp-nav-ind" id="wxp-nav-ind" aria-hidden="true"></span>
          ${tabs}
        </nav>
        <div class="wxp-header-act">${act}</div>
      </div>
    </div>
  </header>`;
}

/* --- Hero · identity plate ----------------------------------------------- */
function heroPlate(d) {
  const p = d.profile;
  const c = counts(d);
  const initial = esc(String(p.display_name || p.username || 'W').trim().slice(0, 1).toUpperCase());
  const avatar = p.avatar_url
    ? `<img src="${esc(p.avatar_url)}" alt="${esc(p.display_name || p.username || 'Profile')}" loading="lazy" decoding="async">`
    : initial;
  const latest = fmtDate(d.posts[0]?.created_at);
  const chips = [
    `<span class="wxp-chip">${icon('image')}VISUALS ${pad2(c.visuals)}</span>`,
    `<span class="wxp-chip">${icon('play')}MOTION ${pad2(c.motion)}</span>`,
    `<span class="wxp-chip">${icon('text')}WRITING ${pad2(c.post)}</span>`,
    latest ? `<span class="wxp-chip">${icon('calendar')}LATEST ${esc(latest)}</span>` : ''
  ].filter(Boolean).join('');
  const cta = d.isOwner
    ? btn('EDIT PROFILE', { variant: 'gold', ico: 'edit', size: 'lg', attrs: 'data-wx-edit' }) + btn('SHARE PROFILE', { variant: 'blue', ico: 'share', size: 'lg', attrs: 'data-wx-share' })
    : btn('SHARE PROFILE', { variant: 'gold', ico: 'share', size: 'lg', attrs: 'data-wx-share' }) + btn('BACK TO FEED', { variant: 'ghost', ico: 'back', size: 'lg', attrs: 'data-wx-back' });
  return `<article class="wxp-card wxp-card-hover wxp-hero-card" data-wx-reveal="rise" data-wx-spot data-wx-tilt>
    <span class="wxp-gloss" aria-hidden="true"></span>
    <span class="wxp-card-hair" aria-hidden="true"></span>
    <span class="wxp-card-corner wxp-card-corner-tl" aria-hidden="true"></span>
    <span class="wxp-card-corner wxp-card-corner-br" aria-hidden="true"></span>
    <div class="wxp-cover">
      <span class="wxp-cover-art" aria-hidden="true"></span>
      <span class="wxp-cover-mesh" aria-hidden="true"></span>
      <span class="wxp-cover-scan" aria-hidden="true"></span>
      <span class="wxp-cover-fade" aria-hidden="true"></span>
      <span class="wxp-cover-tag"><span class="wxp-badge wxp-badge-gold"><i class="wxp-badge-dot"></i>${d.isOwner ? 'YOUR PROFILE' : 'MEMBER'}</span></span>
    </div>
    <div class="wxp-hero-body">
      <div class="wxp-avatar-wrap wxp-card-lift">
        <span class="wxp-avatar-halo wx-spin-slow" aria-hidden="true"></span>
        <span class="wxp-avatar-ring wx-spin-rev" aria-hidden="true"></span>
        <div class="wxp-avatar">${avatar}</div>
        <span class="wxp-avatar-tick" title="WOLVEX member">${icon('check')}</span>
      </div>
      <div class="wxp-identity wxp-card-lift">
        <span class="wxp-kicker">WOLVEX <em>/</em> MEMBER PROFILE</span>
        <h1 class="wxp-name">${esc(p.display_name || p.username || 'WOLVEX')}<em>.</em></h1>
        <div class="wxp-handle-row">
          <span class="wxp-handle">@${esc(p.username || 'member')}</span>
          <span class="wxp-badge">${icon('layers')}${pad2(c.all)} WORKS</span>
        </div>
        <p class="wxp-bio${p.bio ? '' : ' wxp-bio-empty'}">${esc(p.bio || 'Building creative worlds through code, design, motion and ideas.')}</p>
        <div class="wxp-chips">${chips}</div>
        <div class="wxp-hero-cta">${cta}</div>
      </div>
    </div>
  </article>`;
}
/* --- Hero · signal panel -------------------------------------------------
   r=44 in a 100×100 viewBox, so the circumference is 2π·44 = 276.46. The two
   dash properties are custom properties rather than attributes, which lets
   CSS transition the fill from empty on first paint. */
const GAUGE_LEN = 276.5;
function signalRow(ico, key, val, pct) {
  const meter = typeof pct === 'number' ? `<span class="wxp-meter"><i data-wx-meter="${Math.max(0, Math.min(100, pct)).toFixed(0)}%"></i></span>` : '';
  return `<div class="wxp-signal-row">${icon(ico)}<span class="wxp-signal-key">${esc(key)}</span><span class="wxp-signal-val">${esc(val)}</span>${meter}</div>`;
}
function signalPanel(d) {
  const s = signal(d);
  const c = counts(d);
  const reach = d.followers + d.following;
  const latest = fmtDate(d.posts[0]?.created_at);
  return `<aside class="wxp-card wxp-card-hover wxp-signal" data-wx-reveal="slide-left" data-wx-spot>
    <span class="wxp-gloss" aria-hidden="true"></span>
    <span class="wxp-card-hair" aria-hidden="true"></span>
    <div class="wxp-signal-top">
      <span class="wxp-ico">${icon('pulse')}</span>
      <h3>PROFILE SIGNAL</h3>
      <span class="wxp-badge">${s.pct >= 70 ? 'STRONG' : s.pct >= 40 ? 'BUILDING' : 'EARLY'}</span>
    </div>
    <div class="wxp-gauge">
      <svg viewBox="0 0 100 100" role="img" aria-label="Profile signal ${s.pct} percent">
        <defs><linearGradient id="wxpGaugeGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#3fa9dd"/><stop offset=".55" stop-color="#9fdfff"/><stop offset="1" stop-color="#d9b86c"/>
        </linearGradient></defs>
        <circle class="wxp-gauge-track" cx="50" cy="50" r="44"/>
        <circle class="wxp-gauge-fill" cx="50" cy="50" r="44" style="--wx-gauge-len:${GAUGE_LEN};--wx-gauge-off:${GAUGE_LEN}" data-wx-gauge="${(GAUGE_LEN * (1 - s.pct / 100)).toFixed(1)}"/>
      </svg>
      <div class="wxp-gauge-copy">
        <span class="wxp-gauge-num">${s.pct}<small>%</small></span>
        <span class="wxp-gauge-cap">COMPLETENESS</span>
      </div>
    </div>
    <div class="wxp-signal-list">
      ${signalRow('id', 'IDENTITY', `${s.fields}/4 SET`, (s.fields / 4) * 100)}
      ${signalRow('layers', 'ARCHIVE', `${num(c.all)} WORKS`, Math.min(c.all / 24, 1) * 100)}
      ${signalRow('users', 'REACH', num(reach), Math.min(reach / 120, 1) * 100)}
      ${latest ? signalRow('calendar', 'LATEST', latest) : ''}
    </div>
  </aside>`;
}

/* --- Metrics ------------------------------------------------------------- */
function metric(cap, value, sub, ico, unit = '', step = 0) {
  return `<div class="wxp-metric${step ? ` wx-d${step}` : ''}" data-wx-reveal="pop">
    <div class="wxp-metric-top"><span class="wxp-metric-cap">${esc(cap)}</span>${icon(ico)}</div>
    <span class="wxp-metric-num">${esc(value)}${unit ? `<small>${esc(unit)}</small>` : ''}</span>
    <span class="wxp-metric-sub">${esc(sub)}</span>
  </div>`;
}
function metrics(d) {
  const s = signal(d);
  const c = counts(d);
  return `<div class="wxp-shell wxp-metrics">
    ${metric('POSTS', num(c.all), `${pad2(c.visuals)} VISUAL · ${pad2(c.motion)} MOTION`, 'layers', '', 1)}
    ${metric('FOLLOWERS', num(d.followers), 'PEOPLE FOLLOWING', 'users', '', 2)}
    ${metric('FOLLOWING', num(d.following), 'CREATORS TRACKED', 'userPlus', '', 3)}
    ${metric('SIGNAL', String(s.pct), 'IDENTITY · ARCHIVE · REACH', 'spark', '%', 4)}
  </div>`;
}
/* --- SectionHeader + tabs ------------------------------------------------ */
function sectionHead(kicker, title, note, aside = '') {
  return `<div class="wxp-head" data-wx-reveal="slide-up">
    <div class="wxp-head-copy">
      <span class="wxp-kicker">${kicker}</span>
      <h2>${title}</h2>
      ${note ? `<p class="wxp-head-note">${esc(note)}</p>` : ''}
    </div>
    ${aside ? `<div class="wxp-head-aside">${aside}</div>` : ''}
  </div>`;
}
function tabsBar(d) {
  const c = counts(d);
  const tabs = FILTERS.map(f => `<button type="button" class="wxp-tab${f.id === activeFilter ? ' active' : ''}" data-filter="${f.id}" aria-pressed="${f.id === activeFilter ? 'true' : 'false'}">${icon(f.icon)}${f.label}<b>${pad2(c[f.id] || 0)}</b></button>`).join('');
  return `<div class="wxp-tabs-wrap" data-wx-reveal="fade">
    <nav class="wxp-tabs" id="wxp-tabs" aria-label="Filter archive">
      <span class="wxp-tabs-ind" id="wxp-tabs-ind" aria-hidden="true"></span>
      ${tabs}
    </nav>
    <span class="wxp-count" id="wxp-count">${pad2(c.all)} OF ${pad2(c.all)} SHOWN</span>
  </div>`;
}

/* --- PremiumCard · one post ---------------------------------------------
   Three variants, one shell. The generated art for text posts is handed to
   CSS as two colour stops so the gradient itself lives in the sheet. */
function card(post, index) {
  const n = pad2(index + 1);
  const text = String(post.content || '').trim();
  const date = fmtDate(post.created_at);
  const isVideo = Boolean(post.media_url) && post.media_type === 'video';
  const isImage = Boolean(post.media_url) && !isVideo;
  const kind = isVideo ? 'motion' : isImage ? 'visual' : 'text';
  const label = isVideo ? 'MOTION' : isImage ? 'VISUAL' : 'POST';
  const ico = isVideo ? 'play' : isImage ? 'image' : 'text';

  let media;
  if (isVideo) media = `<video src="${esc(post.media_url)}" muted loop playsinline preload="metadata"></video>`;
  else if (isImage) media = `<img src="${esc(post.media_url)}" alt="${esc(text.slice(0, 90) || 'Untitled work')}" loading="lazy" decoding="async">`;
  else media = `<span class="wxp-post-art" style="--wx-art-a:rgba(159,223,255,.${20 + (index * 3) % 12});--wx-art-b:rgba(217,184,108,.${14 + (index * 5) % 10})"></span>`;

  const mid = kind === 'text'
    ? `<p class="wxp-post-quote wxp-card-lift">${esc(text || 'WOLVEX')}</p>`
    : '<span aria-hidden="true"></span>';
  const copy = kind !== 'text' && text ? `<p class="wxp-post-copy">${esc(text)}</p>` : '';

  return `<article class="wxp-card wxp-card-hover wxp-post wxp-post-${kind}" data-wx-reveal="rise" data-wx-spot data-wx-tilt>
    <span class="wxp-post-media">${media}</span>
    <span class="wxp-post-veil" aria-hidden="true"></span>
    <span class="wxp-gloss" aria-hidden="true"></span>
    <span class="wxp-card-hair" aria-hidden="true"></span>
    <span class="wxp-card-corner wxp-card-corner-br" aria-hidden="true"></span>
    ${isVideo ? `<span class="wxp-post-play" aria-hidden="true">${icon('play')}</span>` : ''}
    <div class="wxp-post-top">
      <span class="wxp-post-label"><i aria-hidden="true"></i>${label} / ${n}</span>
      <span class="wxp-ico${kind === 'text' ? ' wxp-ico-blue' : ''}">${icon(ico)}</span>
    </div>
    ${mid}
    <div class="wxp-post-foot wxp-card-lift">
      ${copy}
      <div class="wxp-post-meta"><span>${kind === 'text' ? 'TEXT / PHRASE' : kind === 'motion' ? 'VIDEO / LOOP' : 'STILL / FRAME'}</span>${date ? `<time datetime="${esc(post.created_at)}">${esc(date)}</time>` : ''}</div>
    </div>
  </article>`;
}
/* --- Grid, skeletons, empty ---------------------------------------------- */
function cards(list) {
  return list.map((p, i) => card(p, i)).join('');
}
function skeletons(n = 6) {
  return Array.from({ length: n }, (_, i) => `<div class="wxp-card wxp-skel wx-d${(i % 4) + 1}" data-wx-reveal="fade" aria-hidden="true">
    <span class="wxp-skel-line" style="width:38%"></span>
    <span class="wxp-skel-line" style="width:72%;height:12px"></span>
    <span class="wxp-skel-line" style="width:54%;height:12px"></span>
  </div>`).join('');
}
function emptyPanel(filter) {
  const f = FILTERS.find(x => x.id === filter) || FILTERS[0];
  const copy = filter === 'all'
    ? 'This archive is empty. Published work will appear here as a chronological grid.'
    : `No ${f.label.toLowerCase()} entries in this archive yet. Switch filters to see everything that has been published.`;
  return `<div class="wxp-card wxp-empty" data-wx-reveal="focus">
    <span class="wxp-ico wxp-ico-blue">${icon(f.icon)}</span>
    <h3>NOTHING FILED UNDER ${esc(f.label)}</h3>
    <p>${esc(copy)}</p>
    ${filter === 'all' ? '' : btn('SHOW ALL', { variant: 'ghost', ico: 'grid', attrs: 'data-filter="all"' })}
  </div>`;
}
function archiveBand(d) {
  const c = counts(d);
  const aside = `${btn('SHARE', { variant: 'ghost', ico: 'share', attrs: 'data-wx-share' })}${btn('TOP', { variant: 'ghost', ico: 'spark', attrs: 'data-wx-jump="wxp-identity"' })}`;
  return `<section class="wxp-band" id="wxp-archive" aria-labelledby="wxp-archive-h">
    <div class="wxp-shell">
      ${sectionHead('<em>02</em> / ARCHIVE', '<span id="wxp-archive-h">The <em>archive</em></span>', `${pad2(c.all)} published entries, newest first.`, aside)}
      ${tabsBar(d)}
      <div class="wxp-grid" id="wxp-grid">${d.posts.length ? cards(d.posts) : emptyPanel('all')}</div>
    </div>
  </section>`;
}
function footer() {
  const year = new Date().getFullYear();
  return `<footer class="wxp-footer">
    <div class="wxp-shell">
      <div class="wxp-footer-in" data-wx-reveal="fade">
        <p class="wxp-footer-mark">WOLVEX<em>.</em>VIP<span aria-hidden="true"></span></p>
        <span class="wxp-footer-note">A STUDIO ARCHIVE · ${year}</span>
        <div class="wxp-head-aside">
          ${btn('HOME', { variant: 'ghost', ico: 'home', attrs: 'data-wx-home' })}
          ${btn('BACK TO TOP', { variant: 'ghost', ico: 'spark', attrs: 'data-wx-jump="wxp-identity"' })}
        </div>
      </div>
    </div>
  </footer>`;
}
/* --- State screens -------------------------------------------------------
   Same two states the route has always had (not-found and load failure),
   rendered on the same stage so the atmosphere never blinks out. */
function stateScreen(kind, detail) {
  const notFound = kind === 'notfound';
  return `${atmosphere()}
  <div class="wxp-state">
    <div class="wxp-state-inner">
      <span class="wxp-ico wxp-ico-lg${notFound ? '' : ' wxp-ico-blue'}" aria-hidden="true">${icon(notFound ? 'id' : 'pulse')}</span>
      <span class="wxp-kicker"><em>${notFound ? '404' : '503'}</em> / ${notFound ? 'NO SUCH RECORD' : 'CONNECTION'}</span>
      <h1 class="wxp-state-code">${notFound ? 'USER <em>NOT FOUND</em>' : 'COULD <em>NOT LOAD</em>'}</h1>
      <p>${esc(detail || (notFound ? 'This handle has no profile in the archive.' : 'The profile service did not respond. Check the connection and try again.'))}</p>
      <div class="wxp-state-act">
        ${btn('RETURN HOME', { variant: 'gold', ico: 'home', size: 'lg', attrs: 'data-wx-home' })}
        ${notFound ? '' : btn('RETRY', { variant: 'ghost', ico: 'pulse', attrs: 'data-wx-retry' })}
      </div>
    </div>
  </div>`;
}

/* --- Editor modal --------------------------------------------------------
   Appended INSIDE the page element, never onto <body>: every design token on
   this route is declared on #wolvex-profile-page, so a body-parented modal
   would inherit none of them. See the note in profile-page.css §14. */
function field(name, label, value, note, attrs = '') {
  return `<label class="wxp-field">
    <span>${esc(label)}</span>
    <input name="${name}" type="text" value="${esc(value || '')}" autocomplete="off" spellcheck="false" ${attrs}>
    ${note ? `<em class="wxp-field-note">${esc(note)}</em>` : ''}
  </label>`;
}
function openEditor(d) {
  if (!page || page.querySelector('.wxp-editor-backdrop')) return;
  const p = d.profile;
  const wrap = document.createElement('div');
  wrap.className = 'wxp-editor-backdrop';
  wrap.innerHTML = `<div class="wxp-editor" role="dialog" aria-modal="true" aria-labelledby="wxp-editor-h">
    <div class="wxp-editor-head">
      <div>
        <span class="wxp-kicker"><em>EDIT</em> / RECORD</span>
        <h3 id="wxp-editor-h">Your <em>identity</em></h3>
      </div>
      <button type="button" class="wxp-editor-close" data-wx-cancel aria-label="Close editor">${icon('close')}</button>
    </div>
    <form class="wxp-form" novalidate>
      ${field('display_name', 'DISPLAY NAME', p.display_name, 'Shown as the headline of your profile.')}
      ${field('username', 'USERNAME', p.username, 'Your handle and public URL.')}
      ${field('avatar_url', 'AVATAR URL', p.avatar_url, 'Direct link to a square image.')}
      <label class="wxp-field">
        <span>BIO</span>
        <textarea name="bio" rows="4" maxlength="280" spellcheck="false">${esc(p.bio || '')}</textarea>
        <em class="wxp-field-note">Up to 280 characters.</em>
      </label>
      <p class="wxp-editor-err" data-wx-err hidden></p>
      <div class="wxp-editor-foot">
        ${btn('CANCEL', { variant: 'ghost', ico: 'close', attrs: 'data-wx-cancel' })}
        ${btn('SAVE CHANGES', { variant: 'gold', ico: 'check', attrs: 'data-wx-save' })}
      </div>
    </form>
  </div>`;
  page.appendChild(wrap);
  requestAnimationFrame(() => wrap.querySelector('input[name="display_name"]')?.focus());

  const close = () => { wrap.remove(); page?.querySelector('[data-wx-edit]')?.focus(); };
  wrap.addEventListener('click', e => {
    if (e.target === wrap || e.target.closest('[data-wx-cancel]')) { e.preventDefault(); close(); }
  });
  wrap.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });

  const form = wrap.querySelector('form');
  const err = wrap.querySelector('[data-wx-err]');
  const save = wrap.querySelector('[data-wx-save]');
  form.addEventListener('submit', e => e.preventDefault());
  save.addEventListener('click', async e => {
    e.preventDefault();
    const data = new FormData(form);
    const payload = {
      display_name: String(data.get('display_name') || '').trim(),
      username: String(data.get('username') || '').trim(),
      avatar_url: String(data.get('avatar_url') || '').trim(),
      bio: String(data.get('bio') || '').trim(),
    };
    if (!payload.display_name || !payload.username) {
      err.textContent = 'Display name and username are required.';
      err.hidden = false;
      return;
    }
    err.hidden = true;
    save.disabled = true;
    const saveLabel = save.querySelector('b');
    const savePrev = saveLabel ? saveLabel.textContent : '';
    if (saveLabel) saveLabel.textContent = 'SAVING…';
    const { error } = await supabase.from('profiles').update(payload).eq('id', currentUserId);
    if (error) {
      err.textContent = error.message || 'Could not save changes.';
      err.hidden = false;
      save.disabled = false;
      if (saveLabel) saveLabel.textContent = savePrev;
      return;
    }
    close();
    await render(true);
  });
}
/* ==========================================================================
   BEHAVIOUR
   ========================================================================== */

/* --- Cursor-reactive lighting -------------------------------------------
   One listener for the whole page, rAF-batched, and it only ever writes
   custom properties. The CSS decides what those properties mean, so a frame
   never touches `transform` directly and never fights a :hover rule. */
let ptrEl = null, ptrX = 0, ptrY = 0;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function onPointerMove(e) {
  if (e.pointerType === 'touch') return;
  const el = e.target?.closest?.('[data-wx-spot],[data-wx-tilt],[data-wx-magnetic]');
  if (!el) { clearFx(); return; }
  if (ptrEl && ptrEl !== el) clearFx();
  ptrEl = el; ptrX = e.clientX; ptrY = e.clientY;
  if (!pointerRaf) pointerRaf = requestAnimationFrame(applyFx);
}
function applyFx() {
  pointerRaf = 0;
  const el = ptrEl;
  if (!el) return;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const px = (ptrX - r.left) / r.width;
  const py = (ptrY - r.top) / r.height;
  const cx = clamp(px - .5, -.5, .5);
  const cy = clamp(py - .5, -.5, .5);
  const soft = reduced();
  if (el.hasAttribute('data-wx-spot')) {
    el.style.setProperty('--wx-mx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--wx-my', `${(py * 100).toFixed(1)}%`);
  }
  if (!soft && el.hasAttribute('data-wx-tilt')) {
    el.style.setProperty('--wx-ry', `${(cx * 5).toFixed(2)}deg`);
    el.style.setProperty('--wx-rx', `${(cy * -3.6).toFixed(2)}deg`);
  }
  if (!soft && el.hasAttribute('data-wx-magnetic')) {
    el.style.setProperty('--wx-mag-x', `${(cx * 6).toFixed(2)}px`);
    el.style.setProperty('--wx-mag-y', `${(cy * 4).toFixed(2)}px`);
  }
}
function clearFx() {
  if (pointerRaf) { cancelAnimationFrame(pointerRaf); pointerRaf = 0; }
  if (!ptrEl) return;
  const s = ptrEl.style;
  for (const k of ['--wx-mx', '--wx-my', '--wx-rx', '--wx-ry', '--wx-mag-x', '--wx-mag-y']) s.removeProperty(k);
  ptrEl = null;
}
/* --- Scroll reveal -------------------------------------------------------
   Rooted on the page, because the page is its own scroll container: with the
   default root the observer would measure the document, which never moves. */
function bindReveal() {
  if (!page) return;
  io?.disconnect();
  io = new IntersectionObserver(entries => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      en.target.classList.add('is-in');
      io.unobserve(en.target);
    }
  }, { root: page, rootMargin: '0px 0px -10% 0px', threshold: .12 });
  revealNew();
  requestAnimationFrame(catchUpReveal);
}
function revealNew(scope) {
  if (!io || !page) return;
  (scope || page).querySelectorAll('[data-wx-reveal]:not(.is-in)').forEach(el => io.observe(el));
}
/* Anything already past the fold when it is created — a filter switch, or a
   fast scroll that outruns the observer — is revealed on the spot. */
function catchUpReveal() {
  if (!page) return;
  const h = page.clientHeight || window.innerHeight;
  page.querySelectorAll('[data-wx-reveal]:not(.is-in)').forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.top < h * .95 && r.bottom > -40) { el.classList.add('is-in'); io?.unobserve(el); }
  });
}

/* --- Moving indicators ---------------------------------------------------
   offsetLeft is measured from the padding box, which is exactly where the
   pill's `left:5px` starts, so the 5px is subtracted back out. */
function moveIndicator(navSel, indSel, widthVar, xVar) {
  const nav = page?.querySelector(navSel);
  const ind = page?.querySelector(indSel);
  const active = nav?.querySelector('.active');
  if (!nav || !ind || !active || !active.offsetWidth) return;
  ind.style.setProperty(widthVar, `${active.offsetWidth}px`);
  ind.style.setProperty(xVar, `${active.offsetLeft - 5}px`);
  ind.dataset.wxReady = 'on';
}
const moveNavIndicator = () => moveIndicator('#wxp-nav', '#wxp-nav-ind', '--wx-ind-w', '--wx-ind-x');
const moveTabsIndicator = () => moveIndicator('#wxp-tabs', '#wxp-tabs-ind', '--wx-tab-w', '--wx-tab-x');
/* --- Scroll: stuck header, capped parallax, section spy ------------------
   One rAF-batched handler. The parallax is deliberately capped: an uncapped
   translate on a 400px cover eventually drags the artwork off its own frame. */
function bindScroll() {
  if (!page) return;
  page.addEventListener('scroll', onScroll, { passive: true });
  onResize = () => { moveNavIndicator(); moveTabsIndicator(); catchUpReveal(); };
  window.addEventListener('resize', onResize, { passive: true });
  onScroll();
}
function onScroll() {
  if (scrollRaf || !page) return;
  scrollRaf = requestAnimationFrame(() => {
    scrollRaf = 0;
    if (!page) return;
    const y = page.scrollTop;
    const head = page.querySelector('#wxp-header');
    if (head) head.dataset.wxStuck = y > 14 ? 'on' : 'off';
    page.style.setProperty('--wx-par', reduced() ? '0px' : `${Math.min(y * .14, 52).toFixed(1)}px`);
    spySections(y);
    catchUpReveal();
  });
}
function spySections(y) {
  const line = y + (page.clientHeight || 800) * .32;
  let current = SECTIONS[0].id;
  for (const s of SECTIONS) {
    const el = page.querySelector(`#${s.id}`);
    if (el && el.offsetTop <= line) current = s.id;
  }
  let changed = false;
  page.querySelectorAll('#wxp-nav [data-wx-jump]').forEach(b => {
    const on = b.dataset.wxJump === current;
    if (on !== b.classList.contains('active')) changed = true;
    b.classList.toggle('active', on);
    b.setAttribute('aria-current', on ? 'true' : 'false');
  });
  if (changed) moveNavIndicator();
}

/* --- Instrument boot -----------------------------------------------------
   The gauge and the meters render empty and are filled one frame after mount,
   so their CSS transitions have something to travel from. */
function bootInstruments() {
  if (!page) return;
  requestAnimationFrame(() => {
    page?.querySelectorAll('[data-wx-gauge]').forEach(el => el.style.setProperty('--wx-gauge-off', el.dataset.wxGauge));
    page?.querySelectorAll('[data-wx-meter]').forEach(el => el.style.setProperty('--wx-meter', el.dataset.wxMeter));
  });
}
/* --- Filtering -----------------------------------------------------------
   Same three buckets `counts()` measures, so a tab's number always matches
   what the grid then shows. Only the grid is re-rendered. */
let store = null;
function kindOf(p) { return !p.media_url ? 'post' : p.media_type === 'video' ? 'motion' : 'visuals'; }
function filterPosts(list, f) { return f === 'all' ? list : list.filter(p => kindOf(p) === f); }

function applyFilter(id) {
  if (!page || !store || id === activeFilter) return;
  activeFilter = id;
  const grid = page.querySelector('#wxp-grid');
  const list = filterPosts(store.posts, id);
  page.querySelectorAll('#wxp-tabs .wxp-tab').forEach(b => {
    const on = b.dataset.filter === id;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  moveTabsIndicator();
  const count = page.querySelector('#wxp-count');
  if (count) count.textContent = `${pad2(list.length)} OF ${pad2(store.posts.length)} SHOWN`;
  if (!grid) return;
  grid.innerHTML = list.length ? cards(list) : emptyPanel(id);
  revealNew(grid);
  requestAnimationFrame(catchUpReveal);
}

/* --- Interactions --------------------------------------------------------
   One delegated click handler for the whole page. Controls are addressed by
   data attribute because the same action appears in several places. */
function onClick(e) {
  const t = e.target;
  const tab = t.closest?.('[data-filter]');
  if (tab) { e.preventDefault(); applyFilter(tab.dataset.filter); return; }

  const jump = t.closest?.('[data-wx-jump]');
  if (jump) {
    e.preventDefault();
    const el = page?.querySelector(`#${jump.dataset.wxJump}`);
    if (el) page.scrollTo({ top: Math.max(0, el.offsetTop - 96), behavior: reduced() ? 'auto' : 'smooth' });
    return;
  }
  if (t.closest?.('[data-wx-home]')) { e.preventDefault(); leave('#/home'); return; }
  if (t.closest?.('[data-wx-back]')) { e.preventDefault(); leave('#/home'); return; }
  if (t.closest?.('[data-wx-retry]')) { e.preventDefault(); render(true); return; }
  if (t.closest?.('[data-wx-edit]')) { e.preventDefault(); if (store) openEditor(store); return; }

  const share = t.closest?.('[data-wx-share]');
  if (share) { e.preventDefault(); copyLink(share); }
}
/* Motion posts preview on approach and rewind on exit — never autoplay, and
   never at all when the visitor asked for less motion. */
function onHover(e) {
  if (e.pointerType === 'touch' || reduced()) return;
  const card = e.target?.closest?.('.wxp-post-motion');
  if (!card) return;
  const v = card.querySelector('video');
  if (!v) return;
  if (e.type === 'pointerover') { v.play?.().catch(() => {}); return; }
  if (!card.contains(e.relatedTarget)) { v.pause?.(); try { v.currentTime = 0; } catch {} }
}
function copyLink(el) {
  const label = el.querySelector('b');
  const url = location.href;
  const done = () => {
    el.dataset.wxDone = 'on';
    if (label) label.textContent = 'COPIED';
    setTimeout(() => {
      if (!el.isConnected) return;
      delete el.dataset.wxDone;
      if (label) label.textContent = 'SHARE';
    }, 1200);
  };
  try { navigator.clipboard?.writeText(url).then(done, () => {}); } catch {}
}
function leave(hash) {
  teardown();
  location.hash = hash;
}

/* --- Mount / teardown ---------------------------------------------------- */
function pageMarkup(d) {
  return `${atmosphere()}
    ${navigation(d)}
    <section class="wxp-band wxp-band-hero" id="wxp-identity" aria-labelledby="wxp-identity-h">
      <div class="wxp-shell wxp-hero">
        ${heroPlate(d)}
        ${signalPanel(d)}
      </div>
      ${metrics(d)}
    </section>
    <hr class="wxp-rule" aria-hidden="true">
    ${archiveBand(d)}
    ${footer()}`;
}
function mount(html, kind) {
  unbind();
  page?.remove();
  view = kind;
  page = document.createElement('main');
  page.id = 'wolvex-profile-page';
  page.dataset.wxAnim = 'on';
  page.innerHTML = html;
  document.documentElement.style.overflow = 'hidden';
  document.body.appendChild(page);
  page.addEventListener('click', onClick);
  page.addEventListener('pointermove', onPointerMove, { passive: true });
  page.addEventListener('pointerleave', clearFx, { passive: true });
  page.addEventListener('pointerover', onHover, { passive: true });
  page.addEventListener('pointerout', onHover, { passive: true });
  bindReveal();
  if (kind !== 'profile') return;
  bindScroll();
  bootInstruments();
  requestAnimationFrame(() => { moveNavIndicator(); moveTabsIndicator(); });
}
function mountSkeleton() {
  mount(`${atmosphere()}
    <section class="wxp-band wxp-band-hero" aria-busy="true" aria-label="Loading profile">
      <div class="wxp-shell wxp-hero">
        <div class="wxp-card wxp-skel" style="aspect-ratio:auto;min-height:340px"></div>
        <div class="wxp-card wxp-skel" style="aspect-ratio:auto;min-height:340px"></div>
      </div>
    </section>
    <div class="wxp-shell"><div class="wxp-grid">${skeletons(4)}</div></div>`, 'loading');
}
function unbind() {
  if (pointerRaf) { cancelAnimationFrame(pointerRaf); pointerRaf = 0; }
  if (scrollRaf) { cancelAnimationFrame(scrollRaf); scrollRaf = 0; }
  ptrEl = null;
  io?.disconnect();
  io = null;
  if (onResize) { window.removeEventListener('resize', onResize); onResize = null; }
  if (!page) return;
  page.removeEventListener('click', onClick);
  page.removeEventListener('pointermove', onPointerMove);
  page.removeEventListener('pointerleave', clearFx);
  page.removeEventListener('pointerover', onHover);
  page.removeEventListener('pointerout', onHover);
  page.removeEventListener('scroll', onScroll);
}
function teardown() {
  unbind();
  page?.remove();
  page = null;
  view = null;
  store = null;
  currentUserId = null;
  activeFilter = 'all';
  document.documentElement.style.overflow = '';
}

/* --- Route --------------------------------------------------------------
   The data layer, the redirect on a missing session, the not-found screen and
   the re-render guard are all the original behaviour, unchanged. renderToken
   discards a slow response that lost its race to a newer one. */
async function render(force = false) {
  if (!isProfile()) { teardown(); return; }
  const token = ++renderToken;
  const target = getRouteUser();
  if (!page) mountSkeleton();
  try {
    const data = await getProfileData(target);
    if (token !== renderToken || !isProfile()) return;
    if (!data) {
      if (!target) { leave('#/home'); return; }
      mount(stateScreen('notfound'), 'notfound');
      return;
    }
    if (view === 'profile' && currentUserId === data.profile?.id && !force) return;
    store = data;
    currentUserId = data.profile.id;
    activeFilter = 'all';
    mount(pageMarkup(data), 'profile');
  } catch (error) {
    if (token !== renderToken || !isProfile()) return;
    mount(stateScreen('error', error?.message), 'error');
  }
}

window.addEventListener('hashchange', () => render());
window.addEventListener('pageshow', () => render());
document.addEventListener('DOMContentLoaded', () => render(), { once: true });
render();
