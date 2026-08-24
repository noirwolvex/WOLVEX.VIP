import paper from 'paper';

const ROUTE = '#/drawing';
let root = null;
let frame = null;
let paperCanvas = null;
let scope = null;
let toolInstance = null;
let resizeObserver = null;
let panel = null;
let activeTool = 'select';
let selectedItem = null;
let dragOffset = null;
let draftPath = null;
let history = [];
let historyIndex = -1;
let mounted = false;

const state = {
  color: '#f4d35e',
  width: 6,
  opacity: 1,
};

const STYLE = `
#noir-drawing .paper-panel{border:1px solid rgba(244,211,94,.15);border-radius:18px;background:linear-gradient(145deg,rgba(244,211,94,.055),rgba(255,255,255,.014));box-shadow:inset 0 1px rgba(255,255,255,.07),0 18px 60px rgba(0,0,0,.24);backdrop-filter:blur(22px);padding:12px}
#noir-drawing .paper-title{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:1px 2px 9px;color:rgba(255,255,255,.36);font-size:8px;font-weight:900;letter-spacing:.18em}
#noir-drawing .paper-badge{padding:4px 6px;border-radius:999px;border:1px solid rgba(244,211,94,.22);color:#f4d35e;background:rgba(244,211,94,.06);font-size:7px;letter-spacing:.1em}
#noir-drawing .paper-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
#noir-drawing .paper-btn{border:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.035);color:rgba(255,255,255,.72);border-radius:11px;padding:10px 8px;font:900 8px/1 Inter,sans-serif;letter-spacing:.11em;text-transform:uppercase;cursor:pointer;transition:.22s ease}
#noir-drawing .paper-btn:hover{transform:translateY(-2px);border-color:rgba(244,211,94,.3);color:#fff;box-shadow:0 12px 30px rgba(0,0,0,.2)}
#noir-drawing .paper-btn.active{color:#f4d35e;border-color:rgba(244,211,94,.34);background:rgba(244,211,94,.08);box-shadow:0 0 26px rgba(244,211,94,.06)}
#noir-drawing .paper-btn.wide{grid-column:1/-1}
#noir-drawing .paper-row{display:grid;grid-template-columns:1fr auto;align-items:center;gap:10px;margin:8px 0;color:rgba(255,255,255,.42);font-size:8px;font-weight:900;letter-spacing:.11em}
#noir-drawing .paper-row input[type=color]{width:34px;height:28px;padding:2px;border:1px solid rgba(255,255,255,.1);border-radius:9px;background:transparent}
#noir-drawing .paper-row input[type=range]{grid-column:1/-1;width:100%;accent-color:#f4d35e}
#noir-drawing .paper-help{margin-top:9px;color:rgba(255,255,255,.28);font-size:7px;line-height:1.6;letter-spacing:.08em}
#noir-drawing .draw-canvas-frame{position:relative}
#noir-drawing .paper-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:8;pointer-events:none;touch-action:none}
#noir-drawing .paper-mode-active .paper-canvas{pointer-events:auto}
#noir-drawing .paper-vline{color:#f4d35e!important}
`;

function isActive(){
  return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
}

function injectStyle(){
  if(document.getElementById('noir-paper-style')) return;
  const style=document.createElement('style');
  style.id='noir-paper-style';
  style.textContent=STYLE;
  document.head.appendChild(style);
}

function download(name, content, type){
  const blob=content instanceof Blob ? content : new Blob([content],{type});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download=name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),400);
}

function snapshot(){
  if(!scope?.project) return '';
  return scope.project.exportJSON({asString:true});
}

function pushHistory(){
  const json=snapshot();
  if(!json) return;
  if(history[historyIndex]===json) return;
  history=history.slice(0,historyIndex+1);
  history.push(json);
  if(history.length>50) history.shift();
  historyIndex=history.length-1;
}

function restore(json){
  if(!scope?.project || !json) return;
  scope.project.clear();
  scope.project.importJSON(json);
  selectedItem=null;
  scope.view.update();
}

function undo(){
  if(historyIndex<=0) return;
  historyIndex-=1;
  restore(history[historyIndex]);
  setStatus('PAPER UNDO');
}

function redo(){
  if(historyIndex>=history.length-1) return;
  historyIndex+=1;
  restore(history[historyIndex]);
  setStatus('PAPER REDO');
}

function setStatus(text){
  const el=root?.querySelector('[data-status]');
  if(el) el.textContent=text;
}

function styleItem(item, fill=false){
  if(!item) return;
  const color=new paper.Color(state.color);
  color.alpha=state.opacity;
  if(fill){
    item.fillColor=color;
    item.strokeColor=null;
  }else{
    item.strokeColor=color;
    item.strokeWidth=state.width;
    item.strokeCap='round';
    item.strokeJoin='round';
  }
}

function clearSelection(){
  if(selectedItem) selectedItem.selected=false;
  selectedItem=null;
}

function hitItem(point){
  const hit=scope.project.hitTest(point,{segments:true,stroke:true,fill:true,tolerance:12});
  return hit?.item || null;
}

function installTool(name){
  activeTool=name;
  root?.classList.toggle('paper-mode-active',name!=='select');
  panel?.querySelectorAll('[data-paper-tool]').forEach(btn=>btn.classList.toggle('active',btn.dataset.paperTool===name));
  if(!scope) return;
  if(toolInstance) toolInstance.remove();
  toolInstance=new scope.Tool();
  toolInstance.minDistance=2;

  toolInstance.onMouseDown=(event)=>{
    if(name==='select'){
      const item=hitItem(event.point);
      if(!item){clearSelection();scope.view.update();return;}
      clearSelection();
      selectedItem=item;
      item.selected=true;
      dragOffset=event.point.subtract(item.position);
      setStatus('VECTOR OBJECT SELECTED');
      scope.view.update();
      return;
    }
    if(name==='eraser'){
      const item=hitItem(event.point);
      if(item){item.remove();clearSelection();pushHistory();setStatus('VECTOR OBJECT ERASED');scope.view.update();}
      return;
    }
    if(name==='rect'){
      const from=event.point.subtract(new paper.Point(80,55));
      const rect=new paper.Path.Rectangle(new paper.Rectangle(from,new paper.Size(160,110)),18);
      styleItem(rect,true);
      pushHistory();
      setStatus('ROUNDED VECTOR RECTANGLE');
      scope.view.update();
      return;
    }
    if(name==='circle'){
      const circle=new paper.Path.Circle(event.point,70);
      styleItem(circle,true);
      pushHistory();
      setStatus('VECTOR CIRCLE');
      scope.view.update();
      return;
    }
    if(name==='star'){
      const star=new paper.Path.Star({center:event.point,points:5,radius1:34,radius2:74,insert:true});
      styleItem(star,true);
      pushHistory();
      setStatus('VECTOR STAR');
      scope.view.update();
      return;
    }
    if(name==='line'){
      draftPath=new paper.Path();
      draftPath.add(event.point);
      styleItem(draftPath,false);
      return;
    }
    if(name==='pen' || name==='smooth'){
      draftPath=new paper.Path();
      draftPath.add(event.point);
      styleItem(draftPath,false);
    }
  };

  toolInstance.onMouseDrag=(event)=>{
    if(name==='select' && selectedItem){
      selectedItem.position=event.point.subtract(dragOffset || new paper.Point(0,0));
      scope.view.update();
      return;
    }
    if(!draftPath) return;
    if(name==='line') draftPath.lastSegment.point=event.point;
    else draftPath.add(event.point);
    scope.view.update();
  };

  toolInstance.onMouseUp=(event)=>{
    if(name==='select'){
      if(selectedItem){selectedItem.selected=false;selectedItem.selected=false;pushHistory();scope.view.update();}
      return;
    }
    if(!draftPath) return;
    if(name==='line'){
      draftPath.lastSegment.point=event.point;
    }else if(draftPath.segments.length>2){
      draftPath.simplify(name==='smooth'?6:2);
      if(name==='smooth') draftPath.smooth({type:'geometric'});
    }
    draftPath.fullySelected=false;
    draftPath=null;
    pushHistory();
    setStatus(name==='smooth'?'SMOOTH VECTOR PATH':'VECTOR PATH CREATED');
    scope.view.update();
  };
}

function resize(){
  if(!paperCanvas || !frame || !scope) return;
  const rect=frame.getBoundingClientRect();
  const width=Math.max(320,Math.floor(rect.width));
  const height=Math.max(320,Math.floor(rect.height));
  paperCanvas.width=width;
  paperCanvas.height=height;
  paperCanvas.style.width='100%';
  paperCanvas.style.height='100%';
  scope.view.viewSize=new paper.Size(width,height);
  scope.view.update();
}

function createPanel(){
  if(root.querySelector('.paper-panel')) return root.querySelector('.paper-panel');
  const sidebar=root.querySelector('.draw-sidebar');
  if(!sidebar) return null;
  const el=document.createElement('div');
  el.className='paper-panel';
  el.innerHTML=`
    <div class="paper-title"><span>VECTOR ENGINE</span><span class="paper-badge">PAPER.JS</span></div>
    <div class="paper-grid">
      <button class="paper-btn active" data-paper-tool="select">SELECT</button>
      <button class="paper-btn" data-paper-tool="pen">PEN</button>
      <button class="paper-btn" data-paper-tool="smooth">SMOOTH</button>
      <button class="paper-btn" data-paper-tool="line">LINE</button>
      <button class="paper-btn" data-paper-tool="rect">ROUND RECT</button>
      <button class="paper-btn" data-paper-tool="circle">CIRCLE</button>
      <button class="paper-btn" data-paper-tool="star">STAR</button>
      <button class="paper-btn" data-paper-tool="eraser">ERASE</button>
      <button class="paper-btn" data-paper-action="undo">UNDO</button>
      <button class="paper-btn" data-paper-action="redo">REDO</button>
      <button class="paper-btn wide" data-paper-action="svg">EXPORT VECTOR SVG</button>
      <button class="paper-btn wide" data-paper-action="clear">CLEAR VECTOR LAYER</button>
    </div>
    <label class="paper-row">VECTOR COLOR <input data-paper-color type="color" value="#f4d35e"></label>
    <label class="paper-row">VECTOR WIDTH <span data-paper-width-label>6</span><input data-paper-width type="range" min="1" max="40" value="6"></label>
    <label class="paper-row">OPACITY <span data-paper-opacity-label>100%</span><input data-paper-opacity type="range" min="5" max="100" value="100"></label>
    <div class="paper-help">PAPER.JS VECTOR LAYER • BEZIER-FRIENDLY PATHS • SMOOTHING • HIT TESTING • SVG EXPORT</div>
  `;
  sidebar.prepend(el);
  return el;
}

function bindPanel(){
  panel.addEventListener('click',(event)=>{
    const tool=event.target.closest('[data-paper-tool]')?.dataset.paperTool;
    const action=event.target.closest('[data-paper-action]')?.dataset.paperAction;
    if(tool){installTool(tool);return;}
    if(action==='undo') undo();
    if(action==='redo') redo();
    if(action==='clear'){
      scope?.project.clear();
      clearSelection();
      pushHistory();
      setStatus('VECTOR LAYER CLEARED');
      scope?.view.update();
    }
    if(action==='svg'){
      const svg=scope?.project.exportSVG({asString:true});
      if(svg) download('wolvex-vector.svg',svg,'image/svg+xml');
      setStatus('VECTOR SVG EXPORTED');
    }
  });
  panel.querySelector('[data-paper-color]').addEventListener('input',(event)=>{state.color=event.target.value;});
  panel.querySelector('[data-paper-width]').addEventListener('input',(event)=>{
    state.width=Number(event.target.value);
    panel.querySelector('[data-paper-width-label]').textContent=String(state.width);
  });
  panel.querySelector('[data-paper-opacity]').addEventListener('input',(event)=>{
    state.opacity=Number(event.target.value)/100;
    panel.querySelector('[data-paper-opacity-label]').textContent=`${event.target.value}%`;
  });
}

function createPaper(){
  if(paperCanvas) return;
  paperCanvas=document.createElement('canvas');
  paperCanvas.className='paper-canvas';
  paperCanvas.setAttribute('aria-label','Paper.js vector drawing canvas');
  frame.appendChild(paperCanvas);
  scope=new paper.PaperScope();
  scope.setup(paperCanvas);
  resize();
  pushHistory();
  installTool('select');
}

function mount(){
  if(!isActive()) return destroy();
  const nextRoot=document.querySelector('#noir-drawing');
  const nextFrame=nextRoot?.querySelector('.draw-canvas-frame');
  if(!nextRoot || !nextFrame) return;
  if(mounted && root===nextRoot) return;
  destroy();
  root=nextRoot;
  frame=nextFrame;
  mounted=true;
  injectStyle();
  panel=createPanel();
  if(panel) bindPanel();
  createPaper();
  resizeObserver=new ResizeObserver(resize);
  resizeObserver.observe(frame);
  resize();
  setStatus('FABRIC + PAPER VECTOR ENGINE READY');
}

function destroy(){
  resizeObserver?.disconnect();
  resizeObserver=null;
  toolInstance?.remove();
  toolInstance=null;
  scope?.remove();
  scope=null;
  paperCanvas?.remove();
  paperCanvas=null;
  panel?.remove();
  panel=null;
  root?.classList.remove('paper-mode-active');
  root=null;
  frame=null;
  selectedItem=null;
  draftPath=null;
  history=[];
  historyIndex=-1;
  mounted=false;
}

const observer=new MutationObserver(()=>requestAnimationFrame(mount));
observer.observe(document.body,{childList:true,subtree:true});
window.addEventListener('hashchange',()=>requestAnimationFrame(mount));
document.addEventListener('DOMContentLoaded',()=>requestAnimationFrame(mount),{once:true});
requestAnimationFrame(mount);
