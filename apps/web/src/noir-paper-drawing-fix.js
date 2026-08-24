const ROUTE = '#/drawing';

function isDrawingRoute() {
  return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
}

function applyPaperPointerFix() {
  if (!isDrawingRoute()) return;

  const root = document.querySelector('#noir-drawing');
  const canvas = root?.querySelector('.paper-canvas');
  if (!root || !canvas) return;

  const activePaperTool = root.querySelector('.paper-btn.active[data-paper-tool]')?.dataset.paperTool || '';
  const activeFabricTool = root.querySelector('.draw-tool.active[data-tool]')?.dataset.tool || 'select';
  const paperOwnsInput = Boolean(activePaperTool) && !activeFabricTool;

  // Fabric is the default canvas/input layer. Paper.js only captures the
  // pointer after the user explicitly selects one of the Paper tools.
  const paperInputEnabled = activePaperTool && root.querySelector('.paper-mode-active');
  const shouldCapture = Boolean(paperInputEnabled) || Boolean(activePaperTool && activeFabricTool === 'select' && root.dataset.paperInput === 'on');

  canvas.style.pointerEvents = shouldCapture ? 'auto' : 'none';
  canvas.style.touchAction = shouldCapture ? 'none' : 'auto';
  canvas.style.zIndex = '8';
  canvas.style.cursor = shouldCapture ? 'crosshair' : 'default';
  root.dataset.paperInput = shouldCapture ? 'on' : 'off';
  canvas.setAttribute('data-paper-input-ready', shouldCapture ? 'true' : 'false');
}

function refreshAfterInteraction() {
  requestAnimationFrame(applyPaperPointerFix);
}

let style = document.getElementById('noir-paper-input-fix');
if (!style) {
  style = document.createElement('style');
  style.id = 'noir-paper-input-fix';
  style.textContent = `
    #noir-drawing .paper-canvas {
      position: absolute;
      inset: 0;
      z-index: 8;
      touch-action: auto;
      pointer-events: none;
    }
    #noir-drawing .paper-mode-active .paper-canvas {
      pointer-events: auto;
      touch-action: none;
      cursor: crosshair;
    }
  `;
  document.head.appendChild(style);
}

document.addEventListener('click', refreshAfterInteraction, true);
document.addEventListener('pointerdown', refreshAfterInteraction, true);
const observer = new MutationObserver(refreshAfterInteraction);
observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-paper-input'] });
window.addEventListener('hashchange', refreshAfterInteraction);
document.addEventListener('DOMContentLoaded', refreshAfterInteraction, { once: true });
requestAnimationFrame(applyPaperPointerFix);
