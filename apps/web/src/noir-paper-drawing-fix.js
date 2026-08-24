const ROUTE = '#/drawing';

function isDrawingRoute() {
  return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
}

function setPaperInput(enabled) {
  const root = document.querySelector('#noir-drawing');
  if (!root) return;
  root.classList.toggle('paper-mode-active', enabled);
  root.dataset.paperInput = enabled ? 'on' : 'off';
  const canvas = root.querySelector('.paper-canvas');
  if (canvas) {
    canvas.style.pointerEvents = enabled ? 'auto' : 'none';
    canvas.style.touchAction = enabled ? 'none' : 'auto';
    canvas.style.cursor = enabled ? 'crosshair' : 'default';
    canvas.setAttribute('data-paper-input-ready', enabled ? 'true' : 'false');
  }
}

window.__WOLVEX_SET_DRAW_ENGINE__ = (engine) => {
  if (!isDrawingRoute()) return;
  setPaperInput(engine === 'paper');
};

function syncCanvasInput() {
  if (!isDrawingRoute()) return;
  const root = document.querySelector('#noir-drawing');
  if (!root) return;
  const enabled = root.classList.contains('paper-mode-active');
  const canvas = root.querySelector('.paper-canvas');
  if (!canvas) return;
  canvas.style.pointerEvents = enabled ? 'auto' : 'none';
  canvas.style.touchAction = enabled ? 'none' : 'auto';
  canvas.style.zIndex = '8';
  canvas.style.cursor = enabled ? 'crosshair' : 'default';
  canvas.setAttribute('data-paper-input-ready', enabled ? 'true' : 'false');
}

function handleToolSelection(event) {
  const paperButton = event.target.closest('.paper-btn[data-paper-tool]');
  if (paperButton) {
    window.__WOLVEX_SET_DRAW_ENGINE__?.('paper');
    requestAnimationFrame(syncCanvasInput);
    return;
  }
  const fabricButton = event.target.closest('[data-tool],[data-add],[data-object],[data-history],[data-export],[data-clear]');
  if (fabricButton) {
    window.__WOLVEX_SET_DRAW_ENGINE__?.('fabric');
    requestAnimationFrame(syncCanvasInput);
  }
}

let style = document.getElementById('noir-paper-input-fix');
if (!style) {
  style = document.createElement('style');
  style.id = 'noir-paper-input-fix';
  style.textContent = `
    #noir-drawing .paper-canvas {
      position:absolute;
      inset:0;
      z-index:8;
      pointer-events:none !important;
      touch-action:auto !important;
    }
    #noir-drawing.paper-mode-active .paper-canvas {
      pointer-events:auto !important;
      touch-action:none !important;
      cursor:crosshair;
    }
  `;
  document.head.appendChild(style);
}

document.addEventListener('click', handleToolSelection, false);
const observer = new MutationObserver(() => requestAnimationFrame(syncCanvasInput));
observer.observe(document.body, { childList: true, subtree: true });
window.addEventListener('hashchange', () => {
  setPaperInput(false);
  requestAnimationFrame(syncCanvasInput);
});
document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(syncCanvasInput), { once: true });
requestAnimationFrame(syncCanvasInput);
