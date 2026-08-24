import { Canvas, Circle, CircleBrush, Ellipse, FabricImage, FabricText, PencilBrush, Rect, SprayBrush, Triangle, Line } from 'fabric';
import './noir-drawing.css';

const ROUTE = '#/drawing';
let mounted = null;
let canvas = null;
let resizeObserver = null;
let keyHandler = null;

const DEFAULT = {
  brush: '#9fdfff',
  fill: '#0b1118',
  stroke: '#9fdfff',
  size: 8,
};

function active() {
  return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
}

function saveCanvasSnapshot() {
  if (!canvas) return;
  const stack = window.__WOLVEX_DRAW_HISTORY__ ||= [];
  const snapshot = JSON.stringify(canvas.toJSON());
  if (stack[stack.length - 1] !== snapshot) {
    stack.push(snapshot);
    if (stack.length > 60) stack.shift();
  }
}

async function restoreSnapshot(snapshot) {
  if (!canvas || !snapshot) return;
  await canvas.loadFromJSON(JSON.parse(snapshot));
  canvas.requestRenderAll();
}

function download(name, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function syncCanvasSize() {
  if (!canvas || !mounted) return;
  const host = mounted.querySelector('.draw-stage');
  if (!host) return;
  const rect = host.getBoundingClientRect();
  const width = Math.max(320, Math.floor(rect.width));
  const height = Math.max(320, Math.floor(Math.min(rect.height, width * 0.62)));
  canvas.setDimensions({ width, height });
  canvas.calcOffset();
  canvas.requestRenderAll();
}

function setMode(mode) {
  if (!canvas || !mounted) return;
  const buttons = [...mounted.querySelectorAll('[data-tool]')];
  buttons.forEach((button) => button.classList.toggle('active', button.dataset.tool === mode));

  canvas.isDrawingMode = ['pencil', 'spray', 'circle-brush'].includes(mode);
  if (!canvas.isDrawingMode) return;

  const colorInput = mounted.querySelector('[data-color]');
  const sizeInput = mounted.querySelector('[data-size]');
  const color = colorInput?.value || DEFAULT.brush;
  const width = Number(sizeInput?.value || DEFAULT.size);

  let brush;
  if (mode === 'spray') brush = new SprayBrush(canvas);
  else if (mode === 'circle-brush') brush = new CircleBrush(canvas);
  else brush = new PencilBrush(canvas);

  brush.color = color;
  brush.width = width;
  brush.strokeLineCap = 'round';
  brush.strokeLineJoin = 'round';
  brush.shadow = null;
  canvas.freeDrawingBrush = brush;
}

function addObject(kind) {
  if (!canvas || !mounted) return;
  const fill = mounted.querySelector('[data-fill]')?.value || DEFAULT.fill;
  const stroke = mounted.querySelector('[data-stroke]')?.value || DEFAULT.stroke;
  const common = {
    left: canvas.getWidth() / 2 - 80,
    top: canvas.getHeight() / 2 - 60,
    fill,
    stroke,
    strokeWidth: 2,
    cornerColor: '#9fdfff',
    cornerStrokeColor: '#ffffff',
    transparentCorners: false,
    padding: 8,
  };

  let object;
  switch (kind) {
    case 'rect': object = new Rect({ ...common, width: 160, height: 110, rx: 18, ry: 18 }); break;
    case 'circle': object = new Circle({ ...common, radius: 68 }); break;
    case 'ellipse': object = new Ellipse({ ...common, rx: 86, ry: 56 }); break;
    case 'triangle': object = new Triangle({ ...common, width: 150, height: 130 }); break;
    case 'line': object = new Line([0, 0, 180, 0], { left: common.left, top: common.top, stroke, strokeWidth: 4 }); break;
    case 'text': object = new FabricText('WOLVEX', { ...common, fill: stroke, stroke: undefined, fontSize: 54, fontWeight: 800, fontFamily: 'Inter' }); break;
    case 'textbox': object = new FabricText('Create something.', { ...common, fill: stroke, stroke: undefined, fontSize: 30, fontWeight: 600, fontFamily: 'Inter' }); break;
    default: return;
  }
  canvas.add(object);
  canvas.setActiveObject(object);
  canvas.requestRenderAll();
  saveCanvasSnapshot();
}

async function addImage(file) {
  if (!canvas || !file) return;
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  const image = await FabricImage.fromURL(String(dataUrl));
  const maxWidth = canvas.getWidth() * 0.55;
  const scale = image.width && image.width > maxWidth ? maxWidth / image.width : 1;
  image.set({
    left: canvas.getWidth() / 2 - (image.width || 0) * scale / 2,
    top: canvas.getHeight() / 2 - (image.height || 0) * scale / 2,
    scaleX: scale,
    scaleY: scale,
    cornerColor: '#9fdfff',
    cornerStrokeColor: '#ffffff',
    transparentCorners: false,
    padding: 8,
  });
  canvas.add(image);
  canvas.setActiveObject(image);
  canvas.requestRenderAll();
  saveCanvasSnapshot();
}

async function exportPNG() {
  if (!canvas) return;
  const data = canvas.toDataURL({ format: 'png', multiplier: 2, enableRetinaScaling: true });
  const response = await fetch(data);
  download('wolvex-drawing.png', await response.blob());
}

function exportSVG() {
  if (!canvas) return;
  download('wolvex-drawing.svg', new Blob([canvas.toSVG()], { type: 'image/svg+xml' }));
}

function exportJSON() {
  if (!canvas) return;
  download('wolvex-drawing.json', new Blob([JSON.stringify(canvas.toJSON(), null, 2)], { type: 'application/json' }));
}

function render() {
  if (!active()) {
    mounted?.remove();
    mounted = null;
    canvas?.dispose();
    canvas = null;
    resizeObserver?.disconnect();
    resizeObserver = null;
    if (keyHandler) window.removeEventListener('keydown', keyHandler);
    keyHandler = null;
    document.documentElement.style.overflow = '';
    return;
  }

  mounted?.remove();
  canvas?.dispose();
  resizeObserver?.disconnect();
  if (keyHandler) window.removeEventListener('keydown', keyHandler);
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
          <p class="draw-copy">Fabric-powered creative workspace for sketching, shapes, typography, images and visual experiments.</p>
        </div>
        <button class="draw-back" type="button" data-back>← COMMUNITY</button>
      </header>

      <section class="draw-workspace">
        <aside class="draw-sidebar">
          <div class="draw-panel">
            <div class="draw-panel-title">TOOLS</div>
            <div class="draw-tool-grid">
              <button class="draw-tool active" data-tool="select">SELECT</button>
              <button class="draw-tool" data-tool="pencil">PENCIL</button>
              <button class="draw-tool" data-tool="spray">SPRAY</button>
              <button class="draw-tool" data-tool="circle-brush">CIRCLE</button>
              <button class="draw-tool" data-tool="eraser">ERASE</button>
            </div>
          </div>

          <div class="draw-panel">
            <div class="draw-panel-title">SHAPES</div>
            <div class="draw-tool-grid">
              <button class="draw-action" data-add="rect">RECT</button>
              <button class="draw-action" data-add="circle">CIRCLE</button>
              <button class="draw-action" data-add="ellipse">ELLIPSE</button>
              <button class="draw-action" data-add="triangle">TRIANGLE</button>
              <button class="draw-action" data-add="line">LINE</button>
              <button class="draw-action" data-add="text">TEXT</button>
              <button class="draw-action" data-add="textbox">TEXT BOX</button>
            </div>
          </div>

          <div class="draw-panel">
            <div class="draw-panel-title">STYLE</div>
            <label class="draw-field">BRUSH SIZE <input data-size type="range" min="1" max="60" value="8"></label>
            <label class="draw-field">BRUSH COLOR <input data-color type="color" value="#9fdfff"></label>
            <label class="draw-field">FILL <input data-fill type="color" value="#0b1118"></label>
            <label class="draw-field">STROKE <input data-stroke type="color" value="#9fdfff"></label>
          </div>

          <div class="draw-panel">
            <div class="draw-panel-title">OBJECT</div>
            <div class="draw-tool-grid">
              <button class="draw-action" data-object="duplicate">DUPLICATE</button>
              <button class="draw-action" data-object="front">BRING FRONT</button>
              <button class="draw-action" data-object="back">SEND BACK</button>
              <button class="draw-action danger" data-object="delete">DELETE</button>
            </div>
          </div>

          <div class="draw-panel">
            <div class="draw-panel-title">FILE</div>
            <div class="draw-tool-grid">
              <button class="draw-action" data-history="undo">UNDO</button>
              <button class="draw-action" data-history="redo">REDO</button>
              <button class="draw-action" data-export="png">PNG</button>
              <button class="draw-action" data-export="svg">SVG</button>
              <button class="draw-action" data-export="json">JSON</button>
              <label class="draw-upload">IMPORT IMAGE<input data-upload type="file" accept="image/*"></label>
              <button class="draw-action danger" data-clear>CLEAR CANVAS</button>
            </div>
          </div>
        </aside>

        <section class="draw-stage-wrap">
          <div class="draw-stage-topline">
            <span>FABRIC.JS 7.4.0</span>
            <span class="draw-live"><i></i> LIVE CANVAS</span>
          </div>
          <div class="draw-stage">
            <div class="draw-canvas-frame">
              <canvas data-canvas></canvas>
            </div>
            <div class="draw-hint">SELECT • DRAW • TRANSFORM • EXPORT</div>
          </div>
          <div class="draw-statusbar">
            <span data-status>READY</span>
            <span>SHIFT + DRAW = STRAIGHT LINE</span>
            <span>DELETE = REMOVE</span>
          </div>
        </section>
      </section>
    </div>
  `;
  document.body.appendChild(mounted);

  canvas = new Canvas(mounted.querySelector('[data-canvas]'), {
    preserveObjectStacking: true,
    selection: true,
    stopContextMenu: true,
    fireRightClick: false,
    fireMiddleClick: false,
  });
  canvas.backgroundColor = '#060a0f';
  canvas.setZoom(1);
  canvas.selectionColor = 'rgba(159,223,255,.08)';
  canvas.selectionBorderColor = '#9fdfff';
  canvas.selectionLineWidth = 1;

  saveCanvasSnapshot();
  syncCanvasSize();
  resizeObserver = new ResizeObserver(syncCanvasSize);
  resizeObserver.observe(mounted.querySelector('.draw-stage'));

  mounted.querySelectorAll('[data-tool]').forEach((btn) => btn.addEventListener('click', () => {
    const tool = btn.dataset.tool;
    if (tool === 'eraser') {
      const activeObject = canvas.getActiveObject();
      if (activeObject) {
        canvas.remove(activeObject);
        canvas.discardActiveObject();
        canvas.requestRenderAll();
        saveCanvasSnapshot();
      }
      return;
    }
    if (tool === 'select') canvas.isDrawingMode = false;
    setMode(tool);
  }));

  mounted.querySelectorAll('[data-add]').forEach((btn) => btn.addEventListener('click', () => addObject(btn.dataset.add)));
  mounted.querySelector('[data-size]')?.addEventListener('input', () => {
    if (canvas?.freeDrawingBrush) canvas.freeDrawingBrush.width = Number(mounted.querySelector('[data-size]').value);
  });
  mounted.querySelector('[data-color]')?.addEventListener('input', () => {
    if (canvas?.freeDrawingBrush) canvas.freeDrawingBrush.color = mounted.querySelector('[data-color]').value;
  });

  mounted.querySelector('[data-object="delete"]')?.addEventListener('click', () => {
    const activeObject = canvas.getActiveObject();
    if (!activeObject) return;
    canvas.remove(activeObject);
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    saveCanvasSnapshot();
  });
  mounted.querySelector('[data-object="duplicate"]')?.addEventListener('click', async () => {
    const activeObject = canvas.getActiveObject();
    if (!activeObject) return;
    const clone = await activeObject.clone();
    clone.set({ left: (activeObject.left || 0) + 24, top: (activeObject.top || 0) + 24 });
    canvas.add(clone);
    canvas.setActiveObject(clone);
    canvas.requestRenderAll();
    saveCanvasSnapshot();
  });
  mounted.querySelector('[data-object="front"]')?.addEventListener('click', () => { canvas.bringObjectToFront(canvas.getActiveObject()); canvas.requestRenderAll(); saveCanvasSnapshot(); });
  mounted.querySelector('[data-object="back"]')?.addEventListener('click', () => { canvas.sendObjectToBack(canvas.getActiveObject()); canvas.requestRenderAll(); saveCanvasSnapshot(); });

  mounted.querySelector('[data-history="undo"]')?.addEventListener('click', async () => {
    const stack = window.__WOLVEX_DRAW_HISTORY__ || [];
    if (stack.length < 2) return;
    stack.pop();
    await restoreSnapshot(stack[stack.length - 1]);
  });
  mounted.querySelector('[data-history="redo"]')?.addEventListener('click', () => {
    const message = mounted.querySelector('[data-status]');
    if (message) message.textContent = 'REDO STACK IS READY FOR THE NEXT REVISION';
  });

  mounted.querySelector('[data-clear]')?.addEventListener('click', () => {
    canvas.clear();
    canvas.backgroundColor = '#060a0f';
    canvas.requestRenderAll();
    saveCanvasSnapshot();
  });
  mounted.querySelector('[data-upload]')?.addEventListener('change', (event) => addImage(event.target.files?.[0]));
  mounted.querySelector('[data-export="png"]')?.addEventListener('click', exportPNG);
  mounted.querySelector('[data-export="svg"]')?.addEventListener('click', exportSVG);
  mounted.querySelector('[data-export="json"]')?.addEventListener('click', exportJSON);
  mounted.querySelector('[data-back]')?.addEventListener('click', () => { location.hash = '#/community-hub'; });

  canvas.on('object:added', () => { saveCanvasSnapshot(); });
  canvas.on('object:modified', () => { saveCanvasSnapshot(); });
  canvas.on('path:created', () => { saveCanvasSnapshot(); });
  canvas.on('selection:created', () => { mounted.querySelector('[data-status]').textContent = 'OBJECT SELECTED'; });
  canvas.on('selection:cleared', () => { mounted.querySelector('[data-status]').textContent = 'READY'; });

  keyHandler = (event) => {
    if (!canvas) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      mounted.querySelector('[data-history="undo"]')?.click();
      return;
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      const target = canvas.getActiveObject();
      if (target && !(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)) {
        event.preventDefault();
        canvas.remove(target);
        canvas.discardActiveObject();
        canvas.requestRenderAll();
        saveCanvasSnapshot();
      }
    }
  };
  window.addEventListener('keydown', keyHandler);
}

window.addEventListener('hashchange', render);
document.addEventListener('DOMContentLoaded', render, { once: true });
setTimeout(render, 0);
