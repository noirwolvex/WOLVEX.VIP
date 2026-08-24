import { ActiveSelection, Circle, Ellipse, FabricText, Gradient, Group, IText, Point, Polygon, Polyline, Rect, Shadow, Textbox, filters, Canvas } from 'fabric';

const STYLE_ID = 'wolvex-drawing-advanced-style';
const PANEL_ID = 'wolvex-drawing-advanced-panel';
let activeCanvas = null;
let observer = null;
let originalSetDimensions = null;
let originalDispose = null;
let history = [];
let historyIndex = -1;
let restoring = false;

function installCanvasCapture() {
  if (originalSetDimensions) return;
  originalSetDimensions = Canvas.prototype.setDimensions;
  originalDispose = Canvas.prototype.dispose;
  Canvas.prototype.setDimensions = function (...args) {
    activeCanvas = this;
    window.__WOLVEX_ACTIVE_DRAW_CANVAS__ = this;
    return originalSetDimensions.apply(this, args);
  };
  Canvas.prototype.dispose = function (...args) {
    if (activeCanvas === this) activeCanvas = null;
    if (window.__WOLVEX_ACTIVE_DRAW_CANVAS__ === this) delete window.__WOLVEX_ACTIVE_DRAW_CANVAS__;
    return originalDispose.apply(this, args);
  };
}

function css() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    #${PANEL_ID}{margin-top:10px}
    #${PANEL_ID} .draw-advanced-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
    #${PANEL_ID} button,#${PANEL_ID} select,#${PANEL_ID} input{font:800 8px/1 Inter,"SF Pro Display","Segoe UI",sans-serif;letter-spacing:.08em}
    #${PANEL_ID} button{min-height:34px;border:1px solid rgba(255,255,255,.09);border-radius:9px;background:rgba(255,255,255,.035);color:rgba(255,255,255,.68);cursor:pointer;transition:.2s ease}
    #${PANEL_ID} button:hover{transform:translateY(-1px);border-color:rgba(159,223,255,.26);color:#fff;background:rgba(159,223,255,.06)}
    #${PANEL_ID} .gold:hover{border-color:rgba(244,211,94,.28);background:rgba(244,211,94,.05)}
    #${PANEL_ID} .danger:hover{border-color:rgba(255,100,100,.3);background:rgba(255,80,80,.05)}
    #${PANEL_ID} .draw-advanced-row{display:flex;align-items:center;gap:7px;margin-top:7px}
    #${PANEL_ID} .draw-advanced-row input[type=range]{flex:1;accent-color:#9fdfff}
    #${PANEL_ID} .draw-advanced-row input[type=color]{width:32px;height:30px;padding:2px;border:1px solid rgba(255,255,255,.09);border-radius:8px;background:rgba(255,255,255,.03)}
    #${PANEL_ID} .draw-advanced-label{color:rgba(255,255,255,.35);font-size:8px;min-width:58px}
  `;
  document.head.appendChild(style);
}

function canvasNow() { return window.__WOLVEX_ACTIVE_DRAW_CANVAS__ || activeCanvas; }
function status(text){ document.querySelector('#noir-drawing [data-status]')?.replaceChildren(document.createTextNode(text)); }
function selected(){ const c=canvasNow(); return c?.getActiveObject?.(); }

function snap(){
  const c=canvasNow(); if(!c||restoring)return;
  const value=JSON.stringify(c.toJSON());
  if(history[historyIndex]===value)return;
  history=history.slice(0,historyIndex+1); history.push(value); historyIndex=history.length-1;
  if(history.length>50){history.shift();historyIndex--;}
}
async function restore(value){const c=canvasNow();if(!c||!value)return;restoring=true;await c.loadFromJSON(JSON.parse(value));c.requestRenderAll();restoring=false;}
async function undo(){if(historyIndex<=0)return;historyIndex--;await restore(history[historyIndex]);status('ADVANCED UNDO');}
async function redo(){if(historyIndex>=history.length-1)return;historyIndex++;await restore(history[historyIndex]);status('ADVANCED REDO');}

function add(type){
  const c=canvasNow();if(!c)return;
  const stroke=document.querySelector('#noir-drawing [data-stroke]')?.value||'#9fdfff';
  const fill=document.querySelector('#noir-drawing [data-fill]')?.value||'#0b1118';
  const cx=c.getWidth()/2,cy=c.getHeight()/2;
  let obj;
  if(type==='star') obj=new Polygon(Array.from({length:10},(_,i)=>{const a=-Math.PI/2+i*Math.PI/5,r=i%2?58:122;return{x:122+Math.cos(a)*r,y:122+Math.sin(a)*r};}),{left:cx-122,top:cy-122,fill,stroke,strokeWidth:2});
  if(type==='hex') obj=new Polygon(Array.from({length:6},(_,i)=>{const a=i*Math.PI/3;return{x:76+Math.cos(a)*76,y:76+Math.sin(a)*76};}),{left:cx-76,top:cy-76,fill,stroke,strokeWidth:2});
  if(type==='polyline') obj=new Polyline([{x:0,y:80},{x:60,y:10},{x:130,y:70},{x:205,y:0}],{left:cx-102,top:cy-40,fill:'transparent',stroke,strokeWidth:4});
  if(type==='textbox') obj=new Textbox('WOLVEX CREATIVE', {left:cx-150,top:cy-40,width:300,fontSize:34,fontWeight:800,fontFamily:'Inter',fill:stroke});
  if(type==='itext') obj=new IText('Double-click to edit',{left:cx-150,top:cy+30,fontSize:26,fontFamily:'Inter',fill:'#fff'});
  if(!obj)return;c.add(obj);c.setActiveObject(obj);c.requestRenderAll();snap();
}

function arrange(action){const c=canvasNow();const o=selected();if(!c||!o)return;
  if(action==='front')c.bringObjectToFront(o); if(action==='back')c.sendObjectToBack(o);
  if(action==='flipx')o.set('flipX',!o.flipX); if(action==='flipy')o.set('flipY',!o.flipY);
  if(action==='rotl')o.rotate((o.angle||0)-15); if(action==='rotr')o.rotate((o.angle||0)+15);
  if(action==='center')o.set({left:c.getWidth()/2,top:c.getHeight()/2,originX:'center',originY:'center'});
  if(action==='scaleup')o.scale((o.scaleX||1)*1.1); if(action==='scaledown')o.scale((o.scaleX||1)*.9);
  o.setCoords();c.requestRenderAll();snap();
}

function align(action){const c=canvasNow();if(!c)return;const list=c.getActiveObjects?.()||[];if(!list.length)return;
  const w=c.getWidth(),h=c.getHeight();list.forEach(o=>{if(action==='left')o.set('left',15);if(action==='centerh')o.set('left',w/2-o.getScaledWidth()/2);if(action==='right')o.set('left',w-o.getScaledWidth()-15);if(action==='top')o.set('top',15);if(action==='centerv')o.set('top',h/2-o.getScaledHeight()/2);if(action==='bottom')o.set('top',h-o.getScaledHeight()-15);o.setCoords();});c.requestRenderAll();snap();}

function group(){const c=canvasNow();const o=c.getActiveObject?.();if(!c||!o||o.type!=='activeSelection')return status('SELECT MULTIPLE OBJECTS');const g=o.toGroup();c.setActiveObject(g);c.requestRenderAll();snap();}
function ungroup(){const c=canvasNow();const o=selected();if(!c||!o||o.type!=='group')return status('SELECT A GROUP');const s=o.toActiveSelection();c.setActiveObject(s);c.requestRenderAll();snap();}
function style(action){const c=canvasNow();const o=selected();if(!c||!o)return;
  if(action==='shadow')o.set('shadow',o.shadow?null:new Shadow({color:'rgba(0,0,0,.55)',blur:26,offsetX:8,offsetY:10}));
  if(action==='gradient')o.set('fill',new Gradient({type:'linear',coords:{x1:0,y1:0,x2:320,y2:0},colorStops:[{offset:0,color:'#9fdfff'},{offset:.5,color:'#fff'},{offset:1,color:'#f4d35e'}]}));
  const opacity=document.querySelector(`#${PANEL_ID} [data-adv-opacity]`);if(opacity)o.set('opacity',Number(opacity.value));
  o.setCoords();c.requestRenderAll();snap();
}

function filter(kind){const c=canvasNow();const o=selected();if(!c||!o||o.type!=='image')return status('SELECT AN IMAGE');
  if(kind==='clear'){o.filters=[];} else {const map={gray:filters.Grayscale,invert:filters.Invert,brightness:filters.Brightness,contrast:filters.Contrast,saturation:filters.Saturation};const F=map[kind];if(!F)return;o.filters=[kind==='brightness'?new F({brightness:.12}):kind==='contrast'?new F({contrast:.15}):kind==='saturation'?new F({saturation:.2}):new F()];}
  o.applyFilters();c.requestRenderAll();snap();
}

function addPanel(root){
  if(root.querySelector(`#${PANEL_ID}`))return;
  const sidebar=root.querySelector('.draw-sidebar');if(!sidebar)return;
  const panel=document.createElement('div');panel.className='draw-panel';panel.id=PANEL_ID;
  panel.innerHTML=`<div class="draw-panel-title">ADVANCED</div>
    <div class="draw-advanced-grid"><button data-adv="star">STAR</button><button data-adv="hex">HEX</button><button data-adv="polyline">POLYLINE</button><button data-adv="textbox">TEXTBOX</button><button data-adv="itext">EDIT TEXT</button><button data-adv="group">GROUP</button><button data-adv="ungroup">UNGROUP</button><button data-adv="shadow">SHADOW</button><button data-adv="gradient" class="gold">GRADIENT</button><button data-adv="front">FRONT</button><button data-adv="back">BACK</button><button data-adv="center">CENTER</button><button data-adv="flipx">FLIP X</button><button data-adv="flipy">FLIP Y</button><button data-adv="rotl">ROT −15°</button><button data-adv="rotr">ROT +15°</button><button data-adv="scaleup">SCALE +</button><button data-adv="scaledown">SCALE −</button><button data-adv="left">ALIGN LEFT</button><button data-adv="centerh">ALIGN H</button><button data-adv="right">ALIGN RIGHT</button><button data-adv="top">ALIGN TOP</button><button data-adv="centerv">ALIGN V</button><button data-adv="bottom">ALIGN BOTTOM</button><button data-adv="undo">UNDO</button><button data-adv="redo">REDO</button><button data-adv="gray">GRAYSCALE</button><button data-adv="invert">INVERT</button><button data-adv="brightness">BRIGHTNESS</button><button data-adv="contrast">CONTRAST</button><button data-adv="saturation">SATURATION</button><button data-adv="clear-filter">CLEAR FILTER</button></div>
    <div class="draw-advanced-row"><span class="draw-advanced-label">OPACITY</span><input data-adv-opacity type="range" min="0.05" max="1" step="0.05" value="1"></div>`;
  sidebar.appendChild(panel);
  panel.querySelectorAll('[data-adv]').forEach(btn=>btn.addEventListener('click',()=>{
    const a=btn.dataset.adv;
    if(['star','hex','polyline','textbox','itext'].includes(a))return add(a);
    if(['front','back','center','flipx','flipy','rotl','rotr','scaleup','scaledown'].includes(a))return arrange(a);
    if(['left','centerh','right','top','centerv','bottom'].includes(a))return align(a);
    if(a==='group')return group();if(a==='ungroup')return ungroup();if(a==='shadow'||a==='gradient')return style(a);
    if(a==='undo')return undo();if(a==='redo')return redo();if(a==='gray')return filter('gray');if(a==='invert')return filter('invert');if(a==='brightness')return filter('brightness');if(a==='contrast')return filter('contrast');if(a==='saturation')return filter('saturation');if(a==='clear-filter')return filter('clear');
  }));
  snap();
}

function enhance(){const root=document.querySelector('#noir-drawing');if(!root||!canvasNow())return;addPanel(root);}

installCanvasCapture();
css();
observer=new MutationObserver(()=>enhance());
observer.observe(document.body,{childList:true,subtree:true});
setInterval(enhance,400);
