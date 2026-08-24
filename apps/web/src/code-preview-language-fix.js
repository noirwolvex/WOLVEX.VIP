const ROUTE = '#/code';
const KEY = 'wolvex-code-tree-v2';

const esc = (v='') => String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

function active(){ return location.hash===ROUTE || location.hash.startsWith(`${ROUTE}/`); }
function tree(){ try{return JSON.parse(localStorage.getItem(KEY)||'null');}catch{return null;} }
function project(t){return t?.projects?.find(p=>p.id===t.activeProjectId)||t?.projects?.[0]||null;}
function currentFile(t,p){return p?.files?.find(f=>f.id===t?.activeFileId && f.kind==='file')||p?.files?.find(f=>f.kind==='file')||null;}
function pathFor(files,node){const byId=new Map(files.map(x=>[x.id,x]));const parts=[node.name];let p=node.parent_id?byId.get(node.parent_id):null;let i=0;while(p&&i<40){parts.unshift(p.name);p=p.parent_id?byId.get(p.parent_id):null;i++;}return parts.join('/');}

function normalizeTemplateJavaScript(t,p){
  if(!p?.files)return;
  const legacy = 'document.addEventListener("DOMContentLoaded", () => {\\n  const title = document.querySelector("h1");\\n  if (title) title.textContent = "Hello from WOLVEX JavaScript";\\n});';
  let changed=false;
  for(const f of p.files){
    if(f.kind==='file' && f.language==='javascript' && f.content===legacy.replace(/\\\\n/g,'\\n')){
      f.content='console.log("Hello WOLVEX JavaScript");';
      changed=true;
    }
  }
  if(changed){try{localStorage.setItem(KEY,JSON.stringify(t));}catch{}}
}

function renderPreview(){
  if(!active())return;
  const out=document.querySelector('#out');
  const t=tree();
  const p=project(t);
  const f=currentFile(t,p);
  if(!out||!p||!f)return;

  normalizeTemplateJavaScript(t,p);
  const files=(p.files||[]).filter(x=>x.kind==='file');
  const htmlFile=files.find(x=>x.language==='html'||/\.html?$/i.test(x.name));
  const css=files.filter(x=>/\.css$/i.test(pathFor(p.files,x))).map(x=>x.content||'').join('\n\n');
  const js=files.filter(x=>/\.(?:js|mjs)$/i.test(pathFor(p.files,x))).map(x=>x.content||'').join('\n;\n');
  const lang=f.language;

  if(lang==='html'){
    let html=htmlFile?.content || '<!doctype html><html><head></head><body></body></html>';
    html=html.replace(/<link\b[^>]*href=["'][^"']+\.css["'][^>]*>/gi,'');
    html=html.replace(/<script\b[^>]*src=["'][^"']+\.(?:js|mjs)["'][^>]*><\/script>/gi,'');
    const styles=css?`<style>${css}</style>`:'';
    const script=js?`<script>${js}<\/script>`:'';
    if(/<\/head>/i.test(html))html=html.replace(/<\/head>/i,`${styles}</head>`);else html=`${styles}${html}`;
    if(/<\/body>/i.test(html))html=html.replace(/<\/body>/i,`${script}</body>`);else html+=script;
    out.innerHTML=`<iframe class="wxc-preview-frame wxc-live-preview" title="HTML Live Preview" sandbox="allow-scripts allow-forms allow-modals" srcdoc="${esc(html)}"></iframe>`;
    return;
  }

  if(lang==='css'){
    const html=htmlFile?.content || '<!doctype html><html><head></head><body><h1>WOLVEX CSS PREVIEW</h1></body></html>';
    const safe=html.replace(/<link\b[^>]*href=["'][^"']+\.css["'][^>]*>/gi,'');
    const documentWithCss=safe.replace(/<\/head>/i,`<style>${f.content||''}</style></head>`);
    out.innerHTML=`<iframe class="wxc-preview-frame wxc-live-preview" title="CSS Live Preview" sandbox="allow-scripts" srcdoc="${esc(documentWithCss)}"></iframe>`;
    return;
  }

  if(lang==='javascript'){
    const html=htmlFile?.content || '<!doctype html><html><head></head><body><h1>WOLVEX JS PREVIEW</h1></body></html>';
    const safe=html.replace(/<script\b[^>]*src=["'][^"']+\.(?:js|mjs)["'][^>]*><\/script>/gi,'');
    const documentWithJs=safe.replace(/<\/body>/i,`<script>${f.content||''}<\/script></body>`);
    out.innerHTML=`<iframe class="wxc-preview-frame wxc-live-preview" title="JavaScript Live Preview" sandbox="allow-scripts allow-modals" srcdoc="${esc(documentWithJs)}"></iframe>`;
    return;
  }

  out.innerHTML=`<div class="wxc-preview-info"><strong>${esc(f.name)}</strong><p>Preview is only available for HTML, CSS and JavaScript. ${esc(String(lang).toUpperCase())} will use the secure runner when it is connected.</p></div>`;
}

function bind(){
  if(!active())return;
  const tab=document.querySelector('.wxc-console-tab[data-pane="preview"]');
  if(tab&&!tab.dataset.previewLanguageFix){tab.dataset.previewLanguageFix='1';tab.addEventListener('click',()=>setTimeout(renderPreview,0));}
  const editor=document.querySelector('.wxc-code');
  if(editor&&!editor.dataset.previewLanguageFix){editor.dataset.previewLanguageFix='1';editor.addEventListener('input',()=>{if(document.querySelector('.wxc-console-tab[data-pane="preview"]')?.classList.contains('active'))setTimeout(renderPreview,120);});}
  setTimeout(renderPreview,80);
}
window.addEventListener('hashchange',()=>setTimeout(bind,80));
window.addEventListener('pageshow',()=>setTimeout(bind,80));
document.addEventListener('DOMContentLoaded',bind,{once:true});
setTimeout(bind,200);
