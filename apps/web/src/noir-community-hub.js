import './noir-community-hub.css';

const ROUTE = '#/community-hub';
let mounted = null;
let drawingLoaded = false;

const codingIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8.5 7-5 5 5 5"/><path d="m15.5 7 5 5-5 5"/><path d="m13.5 4-3 16"/></svg>`;
const creativityIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="m18.2 14.5.8 2.3 2.3.8-2.3.8-.8 2.3-.8-2.3-2.3-.8 2.3-.8.8-2.3Z"/></svg>`;
const drawingIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5V7.8l8-3.3 8 3.3v11.7l-8 3.3-8-3.3Z" opacity=".55"/><path d="M8 16.5 16.2 8.3"/><path d="m14.6 7.8 1.6 1.6"/><path d="m7 18 3.2-.9-2.3-2.3L7 18Z"/></svg>`;

function active(){return location.hash===ROUTE || location.hash.startsWith(`${ROUTE}/`);}

async function ensureDrawingRoute(){
  if(drawingLoaded || !(location.hash === '#/drawing' || location.hash.startsWith('#/drawing/'))) return;
  drawingLoaded = true;
  try { await import('./noir-drawing-route.js'); } catch(error){ console.error('[WOLVEX] drawing route failed to load', error); drawingLoaded = false; }
}

function render(){
  if(!active()){
    mounted?.remove();
    mounted=null;
    document.documentElement.style.overflow='';
    return;
  }
  mounted?.remove();
  document.documentElement.style.overflow='hidden';
  mounted=document.createElement('main');
  mounted.id='noir-community-hub';
  mounted.innerHTML=`<div class="nch-shell">
    <header class="nch-head">
      <p class="nch-kicker">NOIR / COMMUNITY</p>
      <h1>Choose your space.</h1>
      <p>Enter one of the WOLVEX spaces below. More destinations can be added here later without changing the main navigation.</p>
    </header>
    <section class="nch-grid" aria-label="WOLVEX destinations">
      <button type="button" class="nch-card" data-destination="coding">
        <span class="nch-index">01</span>
        <span class="nch-icon">${codingIcon}</span>
        <h2>CODING</h2>
        <p>Build websites with HTML, CSS and JavaScript inside WOLVEX CODE.</p>
        <span class="nch-action"><span>OPEN CODING</span><span>→</span></span>
      </button>
      <button type="button" class="nch-card nch-card-creativity" data-destination="creativity">
        <span class="nch-index">02</span>
        <span class="nch-icon nch-icon-creativity">${creativityIcon}</span>
        <h2>CREATIVITY</h2>
        <p>Explore the creative side of WOLVEX through ideas, visual experiments and expressive digital work.</p>
        <span class="nch-action"><span>OPEN CREATIVITY</span><span>→</span></span>
      </button>
      <button type="button" class="nch-card nch-card-drawing" data-destination="drawing">
        <span class="nch-index">03</span>
        <span class="nch-icon nch-icon-drawing">${drawingIcon}</span>
        <h2>DRAWING</h2>
        <p>Create sketches and visual concepts on a focused WOLVEX canvas built for quick ideas and exploration.</p>
        <span class="nch-action"><span>OPEN DRAWING</span><span>→</span></span>
      </button>
    </section>
    <div class="nch-back"><button type="button" data-back>← BACK TO NOIR WOLVEX</button></div>
  </div>`;
  document.body.appendChild(mounted);
  mounted.querySelector('[data-destination="coding"]')?.addEventListener('click',()=>{location.hash='#/code';});
  mounted.querySelector('[data-destination="creativity"]')?.addEventListener('click',()=>{location.hash='#/creativity';});
  mounted.querySelector('[data-destination="drawing"]')?.addEventListener('click',()=>{void ensureDrawingRoute().then(()=>{location.hash='#/drawing';});});
  mounted.querySelector('[data-back]')?.addEventListener('click',()=>{location.hash='#/home';});
}

window.addEventListener('hashchange',()=>{void ensureDrawingRoute();render();});
document.addEventListener('DOMContentLoaded',()=>{void ensureDrawingRoute();render();},{once:true});
void ensureDrawingRoute();
setTimeout(render,0);
