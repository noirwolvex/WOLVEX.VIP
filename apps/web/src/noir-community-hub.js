import './noir-community-hub.css';

const ROUTE = '#/community-hub';
let mounted = null;

const codingIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8.5 7-5 5 5 5"/><path d="m15.5 7 5 5-5 5"/><path d="m13.5 4-3 16"/></svg>`;

function active(){return location.hash===ROUTE || location.hash.startsWith(`${ROUTE}/`);}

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
    </section>
    <div class="nch-back"><button type="button" data-back>← BACK TO NOIR WOLVEX</button></div>
  </div>`;
  document.body.appendChild(mounted);
  mounted.querySelector('[data-destination="coding"]')?.addEventListener('click',()=>{location.hash='#/code';});
  mounted.querySelector('[data-back]')?.addEventListener('click',()=>{history.back();});
}

window.addEventListener('hashchange',render);
document.addEventListener('DOMContentLoaded',render,{once:true});
setTimeout(render,0);