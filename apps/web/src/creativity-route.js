const ROUTE_RE = /^#\/creativity(?:\/)?$/;
let root = null;
let style = null;
const STORE = 'wolvex:creativity:posts';

const seed = [
  { id:'c1', title:'Obsidian Bloom', author:'NOIR STUDIO', tag:'ART DIRECTION', tone:'gold' },
  { id:'c2', title:'After Midnight', author:'@lina', tag:'PHOTOGRAPHY', tone:'blue' },
  { id:'c3', title:'Signal / 04', author:'@noirvex', tag:'DIGITAL ART', tone:'mono' },
  { id:'c4', title:'Soft Collision', author:'@mira', tag:'EXPERIMENTAL', tone:'ice' },
  { id:'c5', title:'Future Relic', author:'@zayn', tag:'3D / MOTION', tone:'amber' },
  { id:'c6', title:'Quiet Geometry', author:'@sora', tag:'DESIGN', tone:'white' },
];

function esc(v=''){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function getPosts(){
  try { const raw=localStorage.getItem(STORE); return raw ? JSON.parse(raw) : seed; } catch { return seed; }
}
function savePosts(posts){try{localStorage.setItem(STORE,JSON.stringify(posts));}catch{}}
function ensureStyle(){
  if(style)return;
  style=document.createElement('link'); style.rel='stylesheet'; style.href='/src/creativity-page.css'; document.head.appendChild(style);
}
function close(){root?.remove();root=null;document.documentElement.classList.remove('wolvex-creativity-active');document.body.classList.remove('wolvex-creativity-active');document.body.style.overflow='';}
function icon(name){
  const map={plus:'<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',arrow:'<svg viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',spark:'<svg viewBox="0 0 24 24"><path d="m12 3 1.6 6.1L20 11l-6.4 1.9L12 21l-1.6-8.1L4 11l6.4-1.9L12 3Z"/></svg>'};return map[name]||'';}
function cardVisual(post,i){
  if(post.image)return `<img src="${esc(post.image)}" alt="${esc(post.title)}" loading="lazy">`;
  return `<div class="cx-visual cx-${esc(post.tone||['gold','blue','mono','ice','amber','white'][i%6])}"><span>${esc(String(i+1).padStart(2,'0'))}</span><b>${esc(post.title||'CREATIVE')}</b><i></i></div>`;
}
function render(){
  ensureStyle();
  const posts=getPosts();
  root=document.createElement('div'); root.id='wolvex-creativity-route';
  root.style.position='fixed';root.style.inset='0';root.style.zIndex='2147483646';root.style.width='100vw';root.style.height='100vh';
  root.innerHTML=`<main class="cx-page">
    <div class="cx-noise"></div><div class="cx-orbit cx-orbit-a"></div><div class="cx-orbit cx-orbit-b"></div>
    <header class="cx-header">
      <button class="cx-brand" type="button"><span class="cx-mark">W</span><span><strong>CREATIVITY</strong><small>WOLVEX / VISUAL CULTURE</small></span></button>
      <nav class="cx-nav"><button data-filter="all" class="active">ALL WORK</button><button data-filter="featured">FEATURED</button><button data-filter="photography">PHOTOGRAPHY</button><button data-filter="digital">DIGITAL</button></nav>
      <button class="cx-add" type="button"><span>${icon('plus')}</span><b>SHARE YOUR WORK</b></button>
    </header>
    <section class="cx-hero">
      <div class="cx-hero-copy"><div class="cx-eyebrow"><span></span> A SPACE FOR ORIGINAL THINKING</div><h1>Make it <em>visible.</em></h1><p>Creative work deserves more than a feed. A living gallery for images, ideas, experiments and visual identities made by the WOLVEX community.</p><div class="cx-hero-meta"><span><b>${posts.length}</b> works</span><span><b>24 / 7</b> creative flow</span><span><b>NOIR</b> visual language</span></div></div>
      <div class="cx-hero-art"><div class="cx-hero-orb"></div><div class="cx-hero-line l1"></div><div class="cx-hero-line l2"></div><span class="cx-hero-index">01 / 06</span><span class="cx-hero-word">CREATE</span></div>
    </section>
    <section class="cx-stage"><div class="cx-stage-head"><div><span class="cx-label">THE GALLERY</span><h2>Selected <em>works.</em></h2></div><p>Scroll through the signal. Open a piece. Find the person behind it.</p></div><div class="cx-grid" id="cx-grid">${posts.map((p,i)=>`<article class="cx-card cx-card-${i%4}" data-tag="${esc(p.tag||'ART')}" data-id="${esc(p.id)}"><div class="cx-media">${cardVisual(p,i)}<div class="cx-media-overlay"><span>${esc(p.tag||'CREATIVE')}</span><button type="button" aria-label="Open work">${icon('arrow')}</button></div></div><div class="cx-card-copy"><div><h3>${esc(p.title||'Untitled')}</h3><p>${esc(p.author||'WOLVEX CREATOR')}</p></div><span class="cx-num">${String(i+1).padStart(2,'0')}</span></div></article>`).join('')}</div></section>
    <footer class="cx-footer"><span>WOLVEX / CREATIVITY</span><span class="cx-footer-line"></span><span>ORIGINALS ONLY</span></footer>
    <dialog class="cx-modal" id="cx-modal"><button class="cx-modal-close" type="button">×</button><div class="cx-upload-layout"><div class="cx-upload-art" id="cx-upload-preview"><div>${icon('spark')}</div><span>PREVIEW</span></div><form id="cx-upload-form"><span class="cx-label">SHARE A NEW WORK</span><h2>Put your <em>idea</em> in the room.</h2><label>Title<input name="title" maxlength="80" placeholder="e.g. Obsidian Bloom" required></label><label>Category<select name="tag"><option>ART DIRECTION</option><option>PHOTOGRAPHY</option><option>DIGITAL ART</option><option>EXPERIMENTAL</option><option>3D / MOTION</option><option>DESIGN</option></select></label><label>Image<input id="cx-file" name="image" type="file" accept="image/*" required></label><div class="cx-upload-actions"><button type="button" class="cx-secondary" id="cx-cancel">Cancel</button><button type="submit" class="cx-primary">Publish ${icon('arrow')}</button></div></form></div></dialog>
  </main>`;
  document.body.appendChild(root);document.documentElement.classList.add('wolvex-creativity-active');document.body.classList.add('wolvex-creativity-active');document.body.style.overflow='hidden';
  const modal=root.querySelector('#cx-modal');
  root.querySelector('.cx-add').onclick=()=>modal.showModal();root.querySelector('#cx-cancel').onclick=()=>modal.close();root.querySelector('.cx-modal-close').onclick=()=>modal.close();
  root.querySelector('#cx-file').onchange=e=>{const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=()=>{root.querySelector('#cx-upload-preview').innerHTML=`<img src="${r.result}" alt="Preview"><span>PREVIEW</span>`};r.readAsDataURL(f);};
  root.querySelector('#cx-upload-form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const file=root.querySelector('#cx-file').files?.[0];if(!file)return;const r=new FileReader();r.onload=()=>{const next={id:`local-${Date.now()}`,title:String(f.get('title')),author:'@you',tag:String(f.get('tag')),tone:'blue',image:String(r.result)};const updated=[next,...getPosts()].slice(0,24);savePosts(updated);modal.close();close();render();};r.readAsDataURL(file);};
  root.querySelectorAll('.cx-nav button').forEach(btn=>btn.onclick=()=>{root.querySelectorAll('.cx-nav button').forEach(b=>b.classList.remove('active'));btn.classList.add('active');const filter=btn.dataset.filter;root.querySelectorAll('.cx-card').forEach(c=>{c.style.display=filter==='all'||filter==='featured'||c.dataset.tag.toLowerCase().includes(filter)?'':'none';});});
  root.querySelector('.cx-brand').onclick=()=>{close();window.location.hash='#/home';};
}
function sync(){if(ROUTE_RE.test(location.hash)){close();render();}else close();}
window.addEventListener('hashchange',sync);window.addEventListener('DOMContentLoaded',sync);sync();
