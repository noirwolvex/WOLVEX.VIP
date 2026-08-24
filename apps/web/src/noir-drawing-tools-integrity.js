import { Circle, CircleBrush, Ellipse, FabricImage, FabricText, IText, Line, PencilBrush, Rect, SprayBrush, Triangle } from 'fabric';

const ROUTE = '#/drawing';
let wiredCanvas = null;
let restoring = false;
let history = [];
let historyIndex = -1;

function active() {
  return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
}

function root() { return document.querySelector('#noir-drawing'); }
function canvas() { return window.__WOLVEX_ACTIVE_DRAW_CANVAS__ || wiredCanvas; }
function status(text) { root()?.querySelector('[data-status]')?.replaceChildren(document.createTextNode(text)); }
function fabricMode() { window.__WOLVEX_SET_DRAW_ENGINE__?.('fabric'); }

function snapshot() {
  const c = canvas();
  return c ? JSON.stringify(c.toJSON()) : '';
}

function pushHistory() {
  const value = snapshot();
  if (!value || restoring || value === history[historyIndex]) return;
  history = history.slice(0, historyIndex + 1);
  history.push(value);
  if (history.length > 80) history.shift();
  historyIndex = history.length - 1;
}

async function restore(value) {
  const c = canvas();
  if (!c || !value) return;
  restoring = true;
  await c.loadFromJSON(JSON.parse(value));
  c.discardActiveObject();
  c.requestRenderAll();
  restoring = false;
}

async function undo() {
  if (historyIndex <= 0) { status('NOTHING TO UNDO'); return; }
  historyIndex -= 1;
  await restore(history[historyIndex]);
  status('UNDO');
}

async function redo() {
  if (historyIndex >= history.length - 1) { status('NOTHING TO REDO'); return; }
  historyIndex += 1;
  await restore(history[historyIndex]);
  status('REDO');
}

function wireCanvas() {
  const c = canvas();
  if (!c || c === wiredCanvas) return;
  wiredCanvas = c;
  history = [];
  historyIndex = -1;
  pushHistory();
  c.on('object:added', () => pushHistory());
  c.on('object:modified', () => pushHistory());
  c.on('object:removed', () => pushHistory());
  c.on('path:created', () => pushHistory());
}

function setBrush(mode) {
  const c = canvas();
  if (!c) return;
  const r = root();
  const color = r?.querySelector('[data-color]')?.value || '#9fdfff';
  const width = Number(r?.querySelector('[data-size]')?.value || 8);
  c.isDrawingMode = mode !== 'select';
  if (mode === 'select') { c.freeDrawingBrush = null; return; }
  let brush;
  if (mode === 'spray') brush = new SprayBrush(c);
  else if (mode === 'circle-brush') brush = new CircleBrush(c);
  else brush = new PencilBrush(c);
  brush.color = color;
  brush.width = width;
  brush.strokeLineCap = 'round';
  brush.strokeLineJoin = 'round';
  c.freeDrawingBrush = brush;
}

function add(kind) {
  const c = canvas();
  const r = root();
  if (!c || !r) return;
  const fill = r.querySelector('[data-fill]')?.value || '#0b1118';
  const stroke = r.querySelector('[data-stroke]')?.value || '#9fdfff';
  const x = c.getWidth() / 2;
  const y = c.getHeight() / 2;
  let object;
  if (kind === 'rect') object = new Rect({ left:x-80, top:y-55, width:160, height:110, rx:18, ry:18, fill, stroke, strokeWidth:2 });
  if (kind === 'circle') object = new Circle({ left:x-68, top:y-68, radius:68, fill, stroke, strokeWidth:2 });
  if (kind === 'ellipse') object = new Ellipse({ left:x-86, top:y-56, rx:86, ry:56, fill, stroke, strokeWidth:2 });
  if (kind === 'triangle') object = new Triangle({ left:x-75, top:y-65, width:150, height:130, fill, stroke, strokeWidth:2 });
  if (kind === 'line') object = new Line([0,0,180,0], { left:x-90, top:y, stroke, strokeWidth:4 });
  if (kind === 'text') object = new FabricText('WOLVEX', { left:x-150, top:y-35, fontSize:54, fontWeight:800, fontFamily:'Inter', fill:stroke });
  if (kind === 'textbox') object = new FabricText('Create something.', { left:x-140, top:y-20, fontSize:30, fontWeight:600, fontFamily:'Inter', fill:stroke });
  if (!object) return;
  c.add(object);
  c.setActiveObject(object);
  c.requestRenderAll();
  status(`${kind.toUpperCase()} CREATED`);
}

async function duplicate() {
  const c = canvas(); const o = c?.getActiveObject(); if (!c || !o) { status('SELECT AN OBJECT'); return; }
  const clone = await o.clone();
  clone.set({ left:(o.left || 0)+24, top:(o.top || 0)+24 });
  c.add(clone); c.setActiveObject(clone); c.requestRenderAll(); status('DUPLICATED');
}

function objectAction(action) {
  const c = canvas(); const o = c?.getActiveObject(); if (!c) return;
  if (!o) { status('SELECT AN OBJECT'); return; }
  if (action === 'front') c.bringObjectToFront(o);
  if (action === 'back') c.sendObjectToBack(o);
  if (action === 'delete') { c.remove(o); c.discardActiveObject(); }
  c.requestRenderAll(); status(action === 'delete' ? 'DELETED' : action === 'front' ? 'BROUGHT TO FRONT' : 'SENT TO BACK');
}

function clearCanvas() {
  const c = canvas(); if (!c) return;
  c.clear(); c.backgroundColor = '#060a0f'; c.discardActiveObject(); c.requestRenderAll(); status('CANVAS CLEARED');
}

async function importImage(input) {
  const c = canvas(); const file = input?.files?.[0]; if (!c || !file) return;
  const dataUrl = await new Promise((resolve,reject)=>{ const reader=new FileReader(); reader.onload=()=>resolve(reader.result); reader.onerror=reject; reader.readAsDataURL(file); });
  const image = await FabricImage.fromURL(String(dataUrl));
  const maxWidth = c.getWidth() * .55;
  const scale = image.width && image.width > maxWidth ? maxWidth / image.width : 1;
  image.set({ left:c.getWidth()/2-(image.width||0)*scale/2, top:c.getHeight()/2-(image.height||0)*scale/2, scaleX:scale, scaleY:scale, cornerColor:'#9fdfff', cornerStrokeColor:'#fff', transparentCorners:false, padding:8 });
  c.add(image); c.setActiveObject(image); c.requestRenderAll(); status('IMAGE IMPORTED');
}

async function exportPNG() {
  const c = canvas(); if (!c) return;
  const data = c.toDataURL({ format:'png', multiplier:2, enableRetinaScaling:true });
  const response = await fetch(data);
  const blob = await response.blob();
  const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='wolvex-drawing.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),500); status('PNG EXPORTED');
}

function exportBlob(name, content, type) {
  const url=URL.createObjectURL(new Blob([content],{type})); const a=document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),500);
}

function bindControls() {
  const r = root(); if (!r) return;
  wireCanvas();
  if (r.dataset.fabricIntegrityBound === 'true') return;
  r.dataset.fabricIntegrityBound = 'true';

  r.querySelector('[data-size]')?.addEventListener('input',()=>{ const c=canvas(); if(c?.freeDrawingBrush) c.freeDrawingBrush.width=Number(r.querySelector('[data-size]').value); });
  r.querySelector('[data-color]')?.addEventListener('input',()=>{ const c=canvas(); if(c?.freeDrawingBrush) c.freeDrawingBrush.color=r.querySelector('[data-color]').value; });
  r.querySelector('[data-upload]')?.addEventListener('change',e=>{ fabricMode(); importImage(e.target); });

  document.addEventListener('keydown',(event)=>{
    if (!active()) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    if ((event.ctrlKey||event.metaKey) && event.key.toLowerCase()==='z') { event.preventDefault(); undo(); }
    else if ((event.ctrlKey||event.metaKey) && event.key.toLowerCase()==='y') { event.preventDefault(); redo(); }
    else if (event.key==='Delete' || event.key==='Backspace') { event.preventDefault(); objectAction('delete'); }
  }, { passive:false });
}

function capture(event) {
  if (!active()) return;
  const target = event.target;
  const fabricTool = target.closest('.draw-tool[data-tool]');
  if (fabricTool) {
    event.preventDefault(); event.stopImmediatePropagation();
    fabricMode();
    r()?.querySelectorAll('[data-tool]')?.forEach(b=>b.classList.toggle('active',b===fabricTool));
    const mode=fabricTool.dataset.tool;
    if (mode==='eraser') { objectAction('delete'); setBrush('select'); }
    else setBrush(mode);
    status(mode==='circle-brush'?'CIRCLE BRUSH ACTIVE':mode==='pencil'?'PENCIL ACTIVE':mode==='spray'?'SPRAY ACTIVE':'SELECT ACTIVE');
    return;
  }

  const addButton = target.closest('[data-add]');
  if (addButton) { event.preventDefault(); event.stopImmediatePropagation(); fabricMode(); add(addButton.dataset.add); return; }

  const objectButton = target.closest('[data-object]');
  if (objectButton) { event.preventDefault(); event.stopImmediatePropagation(); fabricMode(); if(objectButton.dataset.object==='duplicate') duplicate(); else objectAction(objectButton.dataset.object); return; }

  const hist = target.closest('[data-history]');
  if (hist) { event.preventDefault(); event.stopImmediatePropagation(); fabricMode(); if(hist.dataset.history==='undo') undo(); else redo(); return; }

  const exp = target.closest('[data-export]');
  if (exp) { event.preventDefault(); event.stopImmediatePropagation(); fabricMode(); const type=exp.dataset.export; const c=canvas(); if(type==='png') exportPNG(); else if(type==='svg') { exportBlob('wolvex-drawing.svg',c?.toSVG?.()||'', 'image/svg+xml'); status('SVG EXPORTED'); } else if(type==='json') { exportBlob('wolvex-drawing.json',JSON.stringify(c?.toJSON?.()||{},null,2),'application/json'); status('JSON EXPORTED'); } return; }

  const clear = target.closest('[data-clear]');
  if (clear) { event.preventDefault(); event.stopImmediatePropagation(); fabricMode(); clearCanvas(); return; }
}

function boot() {
  if (!active()) return;
  bindControls();
  document.addEventListener('click', capture, true);
  const observer = new MutationObserver(()=>{ if(active()) { bindControls(); if(window.__WOLVEX_ACTIVE_DRAW_CANVAS__!==wiredCanvas) wireCanvas(); } });
  observer.observe(document.body,{childList:true,subtree:true});
}

if (!window.__WOLVEX_DRAWING_TOOLS_INTEGRITY__) {
  window.__WOLVEX_DRAWING_TOOLS_INTEGRITY__ = true;
  document.addEventListener('DOMContentLoaded',boot,{once:true});
  window.addEventListener('hashchange',()=>setTimeout(boot,0));
  setTimeout(boot,0);
}
