const ROUTE = '#/drawing';
const PALETTE = [
  '#000000','#FFFFFF','#9FDFFF','#F4D35E','#FF4D6D','#FF7A00','#FFD166','#06D6A0',
  '#00B4D8','#4D96FF','#7B61FF','#C77DFF','#E76F51','#F72585','#90BE6D','#577590',
  '#1B1F24','#334155','#64748B','#94A3B8','#CBD5E1','#E2E8F0','#F8FAFC','#7C3AED',
];
let rootRef = null;

function active(){return location.hash===ROUTE||location.hash.startsWith(`${ROUTE}/`);}
function root(){return document.querySelector('#noir-drawing');}

function injectStyle(){
  if(document.getElementById('noir-drawing-color-style')) return;
  const style=document.createElement('style');
  style.id='noir-drawing-color-style';
  style.textContent=`
#noir-drawing .color-palette-panel{border:1px solid rgba(255,255,255,.09);border-radius:18px;background:linear-gradient(145deg,rgba(255,255,255,.055),rgba(255,255,255,.014));box-shadow:inset 0 1px rgba(255,255,255,.07),0 18px 60px rgba(0,0,0,.24);backdrop-filter:blur(22px);padding:12px}
#noir-drawing .color-palette-title{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:1px 2px 9px;color:rgba(255,255,255,.36);font-size:8px;font-weight:900;letter-spacing:.18em}
#noir-drawing .color-palette-badge{padding:4px 6px;border-radius:999px;border:1px solid rgba(159,223,255,.2);color:#9fdfff;background:rgba(159,223,255,.05);font-size:7px;letter-spacing:.1em}
#noir-drawing .color-mode-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-bottom:9px}
#noir-drawing .color-mode{border:1px solid rgba(255,255,255,.08);border-radius:8px;background:rgba(255,255,255,.03);color:rgba(255,255,255,.52);padding:7px 4px;font:900 7px/1 Inter,sans-serif;letter-spacing:.08em;cursor:pointer}
#noir-drawing .color-mode.active{color:#fff;border-color:rgba(159,223,255,.3);background:rgba(159,223,255,.07)}
#noir-drawing .color-swatch-grid{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:6px}
#noir-drawing .color-swatch{width:100%;aspect-ratio:1;border:1px solid rgba(255,255,255,.14);border-radius:8px;cursor:pointer;position:relative;box-shadow:inset 0 1px rgba(255,255,255,.22),0 4px 12px rgba(0,0,0,.18);transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease}
#noir-drawing .color-swatch:hover{transform:translateY(-2px) scale(1.04);border-color:rgba(255,255,255,.45);box-shadow:0 8px 18px rgba(0,0,0,.25)}
#noir-drawing .color-swatch.active::after{content:"";position:absolute;inset:3px;border:2px solid #fff;border-radius:5px;box-shadow:0 0 0 1px rgba(0,0,0,.35)}
#noir-drawing .color-custom-row{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;margin-top:9px}
#noir-drawing .color-custom{width:100%;height:34px;padding:4px;border:1px solid rgba(255,255,255,.1);border-radius:9px;background:rgba(255,255,255,.03)}
#noir-drawing .color-hex{border:1px solid rgba(255,255,255,.1);border-radius:9px;background:rgba(255,255,255,.03);color:rgba(255,255,255,.65);padding:9px 8px;font:800 8px/1 Inter,sans-serif;min-width:92px;text-transform:uppercase}
#noir-drawing .color-current{display:flex;align-items:center;gap:7px;margin-top:8px;color:rgba(255,255,255,.3);font-size:7px;font-weight:900;letter-spacing:.12em}
#noir-drawing .color-current i{width:18px;height:18px;border-radius:50%;border:1px solid rgba(255,255,255,.22);box-shadow:inset 0 1px rgba(255,255,255,.25)}
@media(max-width:680px){#noir-drawing .color-swatch-grid{gap:5px}}
`;
  document.head.appendChild(style);
}

function setInput(selector,value){
  const el=rootRef?.querySelector(selector);
  if(!el) return false;
  el.value=value;
  el.dispatchEvent(new Event('input',{bubbles:true}));
  el.dispatchEvent(new Event('change',{bubbles:true}));
  return true;
}

function applyColor(color){
  const mode=rootRef?.dataset.colorMode||'brush';
  if(mode==='brush'){
    setInput('[data-color]',color);
    const paper=rootRef?.querySelector('[data-paper-color]');
    if(rootRef?.classList.contains('paper-mode-active')&&paper){paper.value=color;paper.dispatchEvent(new Event('input',{bubbles:true}));}
  } else if(mode==='fill') setInput('[data-fill]',color);
  else if(mode==='stroke') setInput('[data-stroke]',color);
  else if(mode==='vector') setInput('[data-paper-color]',color);

  const custom=rootRef?.querySelector('[data-palette-custom]');
  if(custom) custom.value=color;
  const hex=rootRef?.querySelector('[data-palette-hex]');
  if(hex) hex.value=color.toUpperCase();
  rootRef?.querySelectorAll('.color-swatch').forEach(s=>s.classList.toggle('active',s.dataset.color===color));
  const current=rootRef?.querySelector('[data-palette-current]');
  if(current) current.style.background=color;
}

function createPanel(){
  if(rootRef?.querySelector('.color-palette-panel')) return;
  const sidebar=rootRef?.querySelector('.draw-sidebar');
  if(!sidebar) return;
  const panel=document.createElement('div');
  panel.className='color-palette-panel';
  panel.innerHTML=`
    <div class="color-palette-title"><span>COLOR PALETTE</span><span class="color-palette-badge">24 COLORS</span></div>
    <div class="color-mode-grid">
      <button class="color-mode active" data-color-mode="brush">BRUSH</button>
      <button class="color-mode" data-color-mode="fill">FILL</button>
      <button class="color-mode" data-color-mode="stroke">STROKE</button>
      <button class="color-mode" data-color-mode="vector">VECTOR</button>
    </div>
    <div class="color-swatch-grid">
      ${PALETTE.map(color=>`<button class="color-swatch${color==='#9FDFFF'?' active':''}" type="button" data-color="${color}" title="${color}" style="background:${color}"></button>`).join('')}
    </div>
    <div class="color-custom-row">
      <input class="color-custom" data-palette-custom type="color" value="#9FDFFF" aria-label="Custom color">
      <input class="color-hex" data-palette-hex value="#9FDFFF" maxlength="7" aria-label="Hex color">
    </div>
    <div class="color-current"><i data-palette-current style="background:#9FDFFF"></i><span>CURRENT COLOR</span></div>
  `;
  sidebar.prepend(panel);
  rootRef.dataset.colorMode='brush';

  panel.querySelectorAll('[data-color-mode]').forEach(btn=>btn.addEventListener('click',()=>{
    rootRef.dataset.colorMode=btn.dataset.colorMode;
    panel.querySelectorAll('[data-color-mode]').forEach(b=>b.classList.toggle('active',b===btn));
  }));
  panel.querySelectorAll('[data-color]').forEach(btn=>btn.addEventListener('click',()=>applyColor(btn.dataset.color)));
  panel.querySelector('[data-palette-custom]')?.addEventListener('input',e=>applyColor(e.target.value.toUpperCase()));
  panel.querySelector('[data-palette-hex]')?.addEventListener('change',e=>{
    const value=e.target.value.trim().toUpperCase();
    if(/^#[0-9A-F]{6}$/.test(value)) applyColor(value);
  });
}

function mount(){
  if(!active()) return;
  const next=root();
  if(!next) return;
  if(next!==rootRef){rootRef=next;injectStyle();createPanel();}
}

const observer=new MutationObserver(()=>requestAnimationFrame(mount));
observer.observe(document.body,{childList:true,subtree:true});
window.addEventListener('hashchange',()=>requestAnimationFrame(mount));
document.addEventListener('DOMContentLoaded',()=>requestAnimationFrame(mount),{once:true});
requestAnimationFrame(mount);
