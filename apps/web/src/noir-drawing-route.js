import './noir-drawing.css';

const ROUTE = '#/drawing';
let mounted = null;
let cleanup = null;

function active(){
  return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
}

function render(){
  cleanup?.();
  cleanup = null;

  if(!active()){
    mounted?.remove();
    mounted = null;
    document.documentElement.style.overflow = '';
    return;
  }

  mounted?.remove();
  document.documentElement.style.overflow = 'hidden';

  mounted = document.createElement('main');
  mounted.id = 'noir-drawing';
  mounted.innerHTML = `
    <div class="draw-ambient draw-ambient-a" aria-hidden="true"></div>
    <div class="draw-ambient draw-ambient-b" aria-hidden="true"></div>
    <div class="draw-grid" aria-hidden="true"></div>
    <div class="draw-shell">
      <header class="draw-head">
        <div>
          <p class="draw-kicker">NOIR / CREATIVE LAB</p>
          <h1>DRAWING <span>STUDIO</span></h1>
          <p class="draw-copy">A focused canvas for sketches, concepts and visual experiments.</p>
        </div>
        <button class="draw-back" type="button" data-back>← COMMUNITY</button>
      </header>

      <section class="draw-stage-wrap">
        <div class="draw-toolbar">
          <div class="draw-tool-group">
            <button class="draw-tool active" data-tool="brush">BRUSH</button>
            <button class="draw-tool" data-tool="eraser">ERASER</button>
          </div>
          <div class="draw-tool-group draw-controls">
            <label>SIZE <input data-size type="range" min="1" max="40" value="6"></label>
            <input data-color type="color" value="#9fdfff" aria-label="Brush color">
            <button class="draw-clear" data-clear type="button">CLEAR</button>
          </div>
        </div>
        <div class="draw-stage">
          <canvas data-canvas></canvas>
          <div class="draw-hint">DRAW ANYTHING <span>•</span> PRESS CLEAR TO RESET</div>
        </div>
      </section>
    </div>
  `;

  document.body.appendChild(mounted);

  const canvas = mounted.querySelector('[data-canvas]');
  const ctx = canvas.getContext('2d');
  const size = mounted.querySelector('[data-size]');
  const color = mounted.querySelector('[data-color]');
  const tools = [...mounted.querySelectorAll('[data-tool]')];
  let drawing = false;
  let lastX = 0;
  let lastY = 0;
  let tool = 'brush';

  function resize(){
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
    const snapshot = canvas.width && canvas.height ? canvas.toDataURL() : null;
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if(snapshot){
      const img = new Image();
      img.onload = ()=>ctx.drawImage(img,0,0,rect.width,rect.height);
      img.src = snapshot;
    }
  }

  function point(e){
    const r = canvas.getBoundingClientRect();
    return { x:e.clientX-r.left, y:e.clientY-r.top };
  }

  function start(e){
    drawing = true;
    const p = point(e);
    lastX = p.x;
    lastY = p.y;
    canvas.setPointerCapture?.(e.pointerId);
  }

  function move(e){
    if(!drawing) return;
    const p = point(e);
    ctx.strokeStyle = tool === 'eraser' ? '#050608' : color.value;
    ctx.lineWidth = Number(size.value);
    ctx.beginPath();
    ctx.moveTo(lastX,lastY);
    ctx.lineTo(p.x,p.y);
    ctx.stroke();
    lastX = p.x;
    lastY = p.y;
  }

  function end(){ drawing = false; }

  canvas.addEventListener('pointerdown', start);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  window.addEventListener('resize', resize);

  tools.forEach(btn=>btn.addEventListener('click',()=>{
    tool = btn.dataset.tool;
    tools.forEach(b=>b.classList.toggle('active', b === btn));
  }));

  mounted.querySelector('[data-clear]').addEventListener('click',()=>{
    ctx.save();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle = '#050608';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.restore();
    resize();
  });

  mounted.querySelector('[data-back]').addEventListener('click',()=>{ location.hash = '#/community-hub'; });
  resize();

  cleanup = ()=>{
    window.removeEventListener('resize', resize);
    canvas.replaceWith(canvas.cloneNode(true));
  };
}

window.addEventListener('hashchange', render);
document.addEventListener('DOMContentLoaded', render, { once:true });
setTimeout(render,0);
