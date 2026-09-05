import { supabase } from './lib/supabase';

const ROUTE_RE = /^#\/creativity(?:\/)?$/;
let root = null;
let style = null;
let artStyle = null;
const TONES = ['gold', 'blue', 'mono', 'ice', 'amber', 'white'];
const CATEGORIES = ['ART DIRECTION', 'PHOTOGRAPHY', 'DIGITAL ART', 'EXPERIMENTAL', '3D / MOTION', 'DESIGN'];
const BROWSE_CATEGORIES = [
    'Animals', 'Art', 'ANIME', 'LANDSCAPE', 'Palestine', 'HOT', 'SEXES', 'OCEANS', 'GIRLS FASHION', 'Beauty', 'SOPRTS', 'CARS', 'VIDEO GAMES', 'MOVIES', 'TV SHOW', 'BAHRAIN', 'couple', 'SAD', 'HAPPY', 'Design', 'Diy And Crafts', 'Food And Drink', 'Home Decor', 'Mens Fashion', 'Quotes', 'Tattoos', 'Travel', 'Weddings', 'Womens Fashion'
];

function esc(v = '') { return String(v).replace(/[&<>\"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;' }[c])); }

function ensureStyle() {
    if (!style) {
        style = document.createElement('link');
        style.rel = 'stylesheet';
        style.href = '/src/creativity-page.css';
        document.head.appendChild(style)
    }
    if (!artStyle) {
        artStyle = document.createElement('link');
        artStyle.rel = 'stylesheet';
        artStyle.href = '/src/creativity-artdirection.css';
        document.head.appendChild(artStyle)
    }
}

function close() {
    if (root) root.remove();
    root = null;
    document.documentElement.classList.remove('wolvex-creativity-active');
    document.body.classList.remove('wolvex-creativity-active');
    document.body.style.overflow = '';
}

function icon(name) { const map = { plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>', arrow: '<svg viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6"/></svg>', spark: '<svg viewBox="0 0 24 24"><path d="m12 3 1.6 6.1L20 11l-6.4 1.9L12 21l-1.6-8.1L4 11l6.4-1.9L12 3Z"/></svg>' }; return map[name] || '' }

function normalizePost(post, i) { const profile = post.profiles || {}; const category = String(post.category || 'CREATIVE').toUpperCase(); return { id: post.id, title: post.content || 'Untitled', author: profile.username ? `@${profile.username}` : (profile.display_name || 'WOLVEX CREATOR'), tag: category, tone: TONES[i % TONES.length], image: post.media_url || '', featured: !!post.is_creativity_featured } }
async function getPosts() { const { data, error } = await supabase.from('posts').select('id,author_id,content,media_url,media_type,created_at,category,is_creativity_featured,profiles!posts_author_id_fkey(username,display_name)').eq('is_creativity', true).order('is_creativity_featured', { ascending: false }).order('created_at', { ascending: false }).limit(24); if (error) throw error; return (data || []).map(normalizePost) }

function cardVisual(post, i) { if (post.image) return `<img src="${esc(post.image)}" alt="${esc(post.title)}" loading="lazy">`; return `<div class="cx-visual cx-${esc(post.tone||TONES[i%TONES.length])}"><span>${esc(String(i+1).padStart(2,'0'))}</span><b>${esc(post.title||'CREATIVE')}</b><i></i></div>` }

function render(posts = []) {
    ensureStyle();
    root = document.createElement('div');
    root.id = 'wolvex-creativity-route';
    root.style.position = 'fixed';
    root.style.inset = '0';
    root.style.zIndex = '2147483646';
    root.style.width = '100vw';
    root.style.height = '100vh';
    root.innerHTML = `<style>
        #wolvex-creativity-route .cx-browse { padding: 32px 0 22px; }
        #wolvex-creativity-route .cx-browse-head { margin-bottom: 30px; }
        #wolvex-creativity-route .cx-category-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(156px, 1fr)); gap: 18px; padding: 4px 0 8px; }
        #wolvex-creativity-route .cx-browse-chip { position: relative; overflow: hidden; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; min-height: 112px; padding: 20px 14px 18px; border-radius: 26px; border: 1px solid rgba(255,255,255,.08); background: linear-gradient(180deg, rgba(255,255,255,.05), rgba(255,255,255,.02)); color: #f5f2ea; transition: transform .28s ease, border-color .28s ease, box-shadow .28s ease, background .28s ease; box-shadow: inset 0 1px rgba(255,255,255,.06), 0 20px 34px rgba(0,0,0,.18); }
        #wolvex-creativity-route .cx-browse-chip::before { content: ""; position: absolute; inset: -26% auto auto -12%; width: 130px; height: 130px; border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,.14), transparent 64%); opacity: .8; }
        #wolvex-creativity-route .cx-browse-chip::after { content: ""; position: absolute; inset: auto -16% -42% auto; width: 140px; height: 140px; border-radius: 50%; background: radial-gradient(circle, rgba(214,171,74,.12), transparent 62%); }
        #wolvex-creativity-route .cx-browse-chip:hover { transform: translateY(-6px) scale(1.01); border-color: rgba(214,171,74,.42); box-shadow: 0 22px 44px rgba(0,0,0,.26), 0 0 30px rgba(214,171,74,.10); }
        #wolvex-creativity-route .cx-browse-mark { position: relative; z-index: 1; display: grid; place-items: center; width: 38px; height: 38px; border-radius: 14px; font-size: 15px; font-weight: 900; letter-spacing: .05em; color: #f9e8b2; background: linear-gradient(135deg, rgba(214,171,74,.22), rgba(255,255,255,.05)); border: 1px solid rgba(214,171,74,.26); box-shadow: inset 0 1px rgba(255,255,255,.08), 0 12px 22px rgba(0,0,0,.14); }
        #wolvex-creativity-route .cx-browse-label { position: relative; z-index: 1; font-size: 10px; letter-spacing: .16em; text-transform: uppercase; font-weight: 800; line-height: 1.6; text-align: center; }
        #wolvex-creativity-route .cx-browse-chip-1 { background: linear-gradient(135deg, rgba(214,171,74,.18), rgba(255,255,255,.04)); }
        #wolvex-creativity-route .cx-browse-chip-2 { background: linear-gradient(135deg, rgba(110,174,255,.16), rgba(255,255,255,.04)); }
        #wolvex-creativity-route .cx-browse-chip-3 { background: linear-gradient(135deg, rgba(255,138,155,.14), rgba(255,255,255,.04)); }
        #wolvex-creativity-route .cx-browse-chip-4 { background: linear-gradient(135deg, rgba(126,210,193,.14), rgba(255,255,255,.04)); }
        #wolvex-creativity-route .cx-browse-chip-5 { background: linear-gradient(135deg, rgba(214,171,74,.10), rgba(255,255,255,.03)); }
        #wolvex-creativity-route .cx-browse-chip-6 { background: linear-gradient(135deg, rgba(177,143,255,.14), rgba(255,255,255,.04)); }
        @media (max-width:760px) { #wolvex-creativity-route .cx-category-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; } #wolvex-creativity-route .cx-browse-chip { min-height: 96px; padding: 16px 10px 14px; } #wolvex-creativity-route .cx-browse-label { letter-spacing: .12em; } }
    </style><main class="cx-page"><div class="cx-noise"></div><div class="cx-orbit cx-orbit-a"></div><div class="cx-orbit cx-orbit-b"></div><header class="cx-header"><button class="cx-brand" type="button"><span class="cx-mark">W</span><span><strong>CREATIVITY</strong><small>WOLVEX / VISUAL CULTURE</small></span></button><nav class="cx-nav"><button data-filter="all" class="active">ALL WORK</button><button data-filter="featured">FEATURED</button><button data-filter="photography">PHOTOGRAPHY</button><button data-filter="digital">DIGITAL</button></nav><button class="cx-add" type="button"><span>${icon('plus')}</span><b>SHARE YOUR WORK</b></button></header><section class="cx-hero"><div class="cx-hero-copy"><div class="cx-eyebrow"><span></span> A SPACE FOR ORIGINAL THINKING</div><h1>Make it <em>visible.</em></h1><p>Creative work deserves more than a feed. A living gallery for images, ideas, experiments and visual identities made by the WOLVEX community.</p><div class="cx-hero-meta"><span><b>${posts.length}</b> works</span><span><b>24 / 7</b> creative flow</span><span><b>NOIR</b> visual language</span></div></div><div class="cx-hero-art"><div class="cx-hero-orb"></div><div class="cx-hero-line l1"></div><div class="cx-hero-line l2"></div><span class="cx-hero-index">01 / 06</span><span class="cx-hero-word">CREATE</span></div></section><section class="cx-browse"><div class="cx-stage-head cx-browse-head"><div><span class="cx-label">BROWSE BY CATEGORY</span><h2>Explore the <em>moods.</em></h2></div><p>Find inspiring directions, visual worlds, and creative styles in one organized space.</p></div><div class="cx-category-grid">${BROWSE_CATEGORIES.map((category, index) => `<button type="button" class="cx-browse-chip cx-browse-chip-${(index % 6) + 1}" data-category="${esc(category)}"><span class="cx-browse-mark">${esc(category.charAt(0).toUpperCase() || 'A')}</span><span class="cx-browse-label">${esc(category)}</span></button>`).join('')}</div></section><section class="cx-stage"><div class="cx-stage-head"><div><span class="cx-label">THE GALLERY</span><h2>Selected <em>works.</em></h2></div><p>Scroll through the signal. Open a piece. Find the person behind it.</p></div><div class="cx-grid" id="cx-grid">${posts.length?posts.map((p,i)=>`<article class="cx-card cx-card-${i%4}" data-tag="${esc(p.tag)}" data-featured="${p.featured?'true':'false'}" data-id="${esc(p.id)}"><div class="cx-media">${cardVisual(p,i)}<div class="cx-media-overlay"><span>${esc(p.tag||'CREATIVE')}</span><button type="button" aria-label="Open work">${icon('arrow')}</button></div></div><div class="cx-card-copy"><div><h3>${esc(p.title||'Untitled')}</h3><p>${esc(p.author||'WOLVEX CREATOR')}</p></div><span class="cx-num">${String(i+1).padStart(2,'0')}</span></div></article>`).join(''):'<div class="cx-card-copy" style="grid-column:1/-1;padding:40px 4px"><div><h3>No creative works yet.</h3><p>Be the first WOLVEX creator to share a work.</p></div></div>'}</div></section><footer class="cx-footer"><span>WOLVEX / CREATIVITY</span><span class="cx-footer-line"></span><span>ORIGINALS ONLY</span></footer><dialog class="cx-modal" id="cx-modal"><button class="cx-modal-close" type="button">×</button><div class="cx-upload-layout"><div class="cx-upload-art" id="cx-upload-preview"><div>${icon('spark')}</div><span>PREVIEW</span></div><form id="cx-upload-form"><span class="cx-label">SHARE A NEW WORK</span><h2>Put your <em>idea</em> in the room.</h2><label>Title<input name="title" maxlength="80" placeholder="e.g. Obsidian Bloom" required></label><label>Category<select name="tag">${CATEGORIES.map(c=>`<option>${c}</option>`).join('')}</select></label><label>Image<input id="cx-file" name="image" type="file" accept="image/*" required></label><div class="cx-upload-actions"><button type="button" class="cx-secondary" id="cx-cancel">Cancel</button><button type="submit" class="cx-primary">Publish ${icon('arrow')}</button></div><p id="cx-upload-error" class="error" hidden></p></form></div></dialog></main>`;document.body.appendChild(root);document.documentElement.classList.add('wolvex-creativity-active');document.body.classList.add('wolvex-creativity-active');document.body.style.overflow='';bindEvents()}
function bindEvents(){const modal=root.querySelector('#cx-modal');root.querySelector('.cx-add').onclick=async()=>{const {data:{session}}=await supabase.auth.getSession();if(!session){window.dispatchEvent(new CustomEvent('wolvex:auth-required'));window.location.hash='#/home';return}modal.showModal()};root.querySelector('#cx-cancel').onclick=()=>modal.close();root.querySelector('.cx-modal-close').onclick=()=>modal.close();root.querySelector('#cx-file').onchange=e=>{const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=()=>{root.querySelector('#cx-upload-preview').innerHTML=`<img src="${r.result}" alt="Preview"><span>PREVIEW</span>`};r.readAsDataURL(f)};root.querySelector('#cx-upload-form').onsubmit=publishWork;root.querySelectorAll('.cx-nav button').forEach(btn=>btn.onclick=()=>{root.querySelectorAll('.cx-nav button').forEach(b=>b.classList.remove('active'));btn.classList.add('active');applyFilter(btn.dataset.filter)});root.querySelector('.cx-brand').onclick=()=>{close();window.location.hash='#/home'}}
function applyFilter(filter){root.querySelectorAll('.cx-card').forEach(c=>{const tag=c.dataset.tag.toLowerCase();const featured=c.dataset.featured==='true';const show=filter==='all'||(filter==='featured'&&featured)||(filter==='photography'&&tag.includes('photography'))||(filter==='digital'&&tag.includes('digital'));c.style.display=show?'':'none'})}
async function publishWork(e){e.preventDefault();const form=e.target;const errorEl=root.querySelector('#cx-upload-error');const submit=form.querySelector('.cx-primary');errorEl.hidden=true;submit.disabled=true;const file=root.querySelector('#cx-file').files?.[0];const title=String(new FormData(form).get('title')||'').trim();const category=String(new FormData(form).get('tag')||'').trim();try{const {data:{user}}=await supabase.auth.getUser();if(!user)throw new Error('Please sign in before publishing a work.');if(!file)throw new Error('Choose an image first.');const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,'-');const path=`${user.id}/creativity/${crypto.randomUUID()}-${safeName}`;const {error:uploadError}=await supabase.storage.from('post-media').upload(path,file,{contentType:file.type,upsert:false});if(uploadError)throw uploadError;const {data:publicUrl}=supabase.storage.from('post-media').getPublicUrl(path);const {error:insertError}=await supabase.from('posts').insert({author_id:user.id,content:title,media_url:publicUrl.publicUrl,media_type:'image',category,is_creativity:true});if(insertError){await supabase.storage.from('post-media').remove([path]);throw insertError}modalCloseAndRefresh()}catch(err){errorEl.textContent=err?.message||'Unable to publish this work.';errorEl.hidden=false}finally{submit.disabled=false}}
function modalCloseAndRefresh(){const modal=root.querySelector('#cx-modal');modal.close();close();renderRoute()}
async function renderRoute(){if(!ROUTE_RE.test(location.hash)){close();return}close();ensureStyle();try{const posts=await getPosts();if(!ROUTE_RE.test(location.hash))return;render(posts)}catch(err){render([]);const grid=root.querySelector('#cx-grid');if(grid)grid.innerHTML=`<div class="cx-card-copy" style="grid-column:1/-1;padding:40px 4px"><div><h3>Unable to load the gallery.</h3><p>${esc(err?.message||'Supabase connection failed.')}</p></div></div>`}}
function sync(){if(ROUTE_RE.test(location.hash))void renderRoute();else close()}
window.addEventListener('hashchange',sync);window.addEventListener('DOMContentLoaded',sync);sync();