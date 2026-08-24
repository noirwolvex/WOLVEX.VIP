const ROUTE = '#/drawing';

function applyPaperPointerFix() {
  if (location.hash !== ROUTE && !location.hash.startsWith(`${ROUTE}/`)) return;
  const root = document.querySelector('#noir-drawing');
  const canvas = root?.querySelector('.paper-canvas');
  if (!canvas) return;

  canvas.style.pointerEvents = 'auto';
  canvas.style.touchAction = 'none';
  canvas.style.zIndex = '8';
  canvas.setAttribute('data-paper-input-ready', 'true');

  let style = document.getElementById('noir-paper-input-fix');
  if (!style) {
    style = document.createElement('style');
    style.id = 'noir-paper-input-fix';
    style.textContent = `
      #noir-drawing .paper-canvas {
        pointer-events: auto !important;
        touch-action: none !important;
        cursor: crosshair;
      }
      #noir-drawing .paper-mode-active .paper-canvas {
        cursor: crosshair;
      }
    `;
    document.head.appendChild(style);
  }
}

const observer = new MutationObserver(() => requestAnimationFrame(applyPaperPointerFix));
observer.observe(document.body, { childList: true, subtree: true });
window.addEventListener('hashchange', () => requestAnimationFrame(applyPaperPointerFix));
document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(applyPaperPointerFix), { once: true });
requestAnimationFrame(applyPaperPointerFix);
