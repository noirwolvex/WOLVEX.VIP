import { supabase } from './lib/supabase';

const ROUTE = '#/code';
const STORAGE_KEY = 'wolvex-code-tree-v2';
let previewing = false;

const active = () => location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
const isHtml = (f) => f?.kind === 'file' && (f.language === 'html' || /\.html?$/i.test(f.name || ''));
const isCss = (f) => f?.kind === 'file' && (f.language === 'css' || /\.css$/i.test(f.name || ''));
const isJs = (f) => f?.kind === 'file' && (f.language === 'javascript' || /\.(?:js|mjs)$/i.test(f.name || ''));

function loadState() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch { return null; }
}

function currentProjectId() {
  return loadState()?.activeProjectId || null;
}

async function loadProjectFiles(projectId) {
  if (!projectId) return [];
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return [];
  const { data, error } = await supabase
    .from('code_files')
    .select('id,name,language,content,kind,parent_id,sort_order')
    .eq('project_id', projectId)
    .order('sort_order', { ascending: true });
  if (error) return [];
  return data || [];
}

function normalizePath(path) {
  const raw = String(path || '').split('#')[0].split('?')[0].replace(/^\.\//, '').replace(/^\//, '');
  const stack = [];
  for (const part of raw.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') stack.pop(); else stack.push(part);
  }
  return stack.join('/') || 'index.html';
}

function pathFor(node, files) {
  const byId = new Map(files.map(f => [f.id, f]));
  const parts = [node.name];
  let parent = node.parent_id ? byId.get(node.parent_id) : null;
  let guard = 0;
  while (parent && guard < 64) {
    parts.unshift(parent.name);
    parent = parent.parent_id ? byId.get(parent.parent_id) : null;
    guard++;
  }
  return normalizePath(parts.join('/'));
}

function fileMap(files) {
  const map = new Map();
  for (const f of files) {
    if (f.kind !== 'file') continue;
    const path = pathFor(f, files);
    map.set(path, f);
    if (!map.has(normalizePath(f.name))) map.set(normalizePath(f.name), f);
  }
  return map;
}

function resolvePath(fromPath, target) {
  const href = String(target || '').trim();
  if (!href || /^(?:[a-z][a-z0-9+.-]*:|\/\/|data:|blob:|#)/i.test(href)) return null;
  const base = fromPath.split('/').slice(0, -1);
  return normalizePath(href.startsWith('/') ? href : [...base, href].join('/'));
}

function composePage(target, files) {
  const html = target?.content || '<!doctype html><html><head></head><body></body></html>';
  const htmlPath = pathFor(target, files);
  const css = files.filter(isCss).map(f => `/* ${pathFor(f, files)} */\n${f.content || ''}`).join('\n\n');
  const js = files.filter(isJs).map(f => `// ${pathFor(f, files)}\n${f.content || ''}`).join('\n;\n');

  let page = html
    .replace(/<link\b[^>]*href=["'][^"']+\.css["'][^>]*>/gi, '')
    .replace(/<script\b[^>]*src=["'][^"']+\.(?:js|mjs)["'][^>]*><\/script>/gi, '');

  if (css) {
    const tag = `<style data-wolvex-preview>\n${css}\n</style>`;
    page = /<\/head>/i.test(page) ? page.replace(/<\/head>/i, `${tag}</head>`) : `${tag}${page}`;
  }
  if (js) {
    const tag = `<script data-wolvex-preview>\n${js}\n<\/script>`;
    page = /<\/body>/i.test(page) ? page.replace(/<\/body>/i, `${tag}</body>`) : `${page}${tag}`;
  }
  return { page, htmlPath };
}

function buildRuntime(files) {
  const serializable = files
    .filter(f => f.kind === 'file')
    .map(f => ({ path: pathFor(f, files), name: f.name, content: f.content || '', language: f.language || '' }));
  const payload = JSON.stringify(serializable).replace(/<\//g, '<\\/');

  return `<script data-wolvex-runtime>(function(){
const FILES=${payload};
const MAP=new Map(FILES.map(f=>[f.path,f]));
let CURRENT='index.html';

const normalize=p=>{const raw=String(p||'').split('#')[0].split('?')[0].replace(/^\\.\\//,'').replace(/^\\//,'');const out=[];for(const part of raw.split('/')){if(!part||part==='.')continue;if(part==='..')out.pop();else out.push(part)}return out.join('/')||'index.html'};
const resolve=(from,target)=>{const href=String(target||'').trim();if(!href||/^(?:[a-z][a-z0-9+.-]*:|\\/\\/|data:|blob:|#)/i.test(href))return null;const base=from.split('/').slice(0,-1);return normalize(href.startsWith('/')?href:[...base,href].join('/'))};

const decorate=()=>{
  document.querySelectorAll('a[href]').forEach(a=>{
    if(a.dataset.wolvexBound==='1')return;
    a.dataset.wolvexBound='1';
    a.addEventListener('click',e=>{
      const href=a.getAttribute('href')||'';
      const target=resolve(CURRENT,href);
      if(!target||!MAP.has(target))return;
      e.preventDefault();
      e.stopPropagation();
      navigate(target);
    });
  });
};

const renderDocument=(targetPath)=>{
  const normalized=normalize(targetPath);
  const entry=MAP.get(normalized)||MAP.get('index.html');
  if(!entry)return false;
  CURRENT=normalize(entry.path);
  const css=FILES.filter(f=>f.language==='css'||/\\.css$/i.test(f.name)).map(f=>f.content||'').join('\\n\\n');
  const js=FILES.filter(f=>f.language==='javascript'||/\\.(?:js|mjs)$/i.test(f.name)).map(f=>f.content||'').join('\\n;\\n');
  let html=entry.content||'<html><head></head><body></body></html>';
  html=html.replace(/<link\\b[^>]*href=["'][^"']+\\.css["'][^>]*>/gi,'').replace(/<script\\b[^>]*src=["'][^"']+\\.(?:js|mjs)["'][^>]*><\\/script>/gi,'');
  if(css){const tag='<style data-wolvex-preview>\\n'+css+'\\n</style>';html=/<\\/head>/i.test(html)?html.replace(/<\\/head>/i,tag+'</head>'):tag+html;}
  if(js){const tag='<script data-wolvex-preview>\\n'+js+'\\n<\\/script>';html=/<\\/body>/i.test(html)?html.replace(/<\\/body>/i,tag+'</body>'):html+tag;}

  const parsed=new DOMParser().parseFromString(html,'text/html');
  document.head.innerHTML=parsed.head.innerHTML;
  document.body.innerHTML=parsed.body.innerHTML;
  decorate();
  return true;
};

const navigate=target=>{if(!renderDocument(target))return;history.pushState({wolvexPath:CURRENT},'',location.href);};

window.addEventListener('popstate',()=>{const target=normalize((history.state&&history.state.wolvexPath)||'index.html');renderDocument(target);});
window.__WOLVEX_CURRENT__=()=>CURRENT;
window.__WOLVEX_NAVIGATE__=navigate;
window.__WOLVEX_PREVIEW_BOOT__=()=>decorate();
})();</script>`;
}

function compose(files, requestedPath = 'index.html') {
  const map = fileMap(files);
  const requested = normalizePath(requestedPath);
  const target = map.get(requested) || [...map.values()].find(isHtml);
  if (!target) return '<!doctype html><html><body><h2>WOLVEX CODE</h2><p>Create an HTML page in the project.</p></body></html>';
  const { page, htmlPath } = composePage(target, files);
  const runtime = buildRuntime(files).replace("let CURRENT='index.html';", `let CURRENT=${JSON.stringify(htmlPath)};`);
  return /<\/body>/i.test(page) ? page.replace(/<\/body>/i, `${runtime}</body>`) : `${page}${runtime}`;
}

async function renderVirtualPreview() {
  if (!active() || previewing) return;
  const projectId = currentProjectId();
  if (!projectId) return;
  const files = await loadProjectFiles(projectId);
  const htmlFiles = files.filter(isHtml);
  if (!htmlFiles.length) return;

  const out = document.querySelector('#out');
  const shell = document.querySelector('.wxc-main');
  const editor = document.querySelector('.wxc-editor');
  const consolePanel = document.querySelector('.wxc-console');
  if (!out || !shell || !editor || !consolePanel) return;

  previewing = true;
  out.innerHTML = '';
  const iframe = document.createElement('iframe');
  iframe.className = 'wxc-preview-frame wxc-live-preview wxc-db-preview';
  iframe.title = 'WOLVEX Database Website Preview';
  iframe.setAttribute('sandbox', 'allow-scripts allow-forms allow-modals');
  iframe.style.width = '100%';
  iframe.style.height = '100%';
  iframe.style.minHeight = '560px';
  iframe.style.border = '0';
  iframe.style.borderRadius = '16px';
  iframe.style.background = '#fff';
  iframe.srcdoc = compose(files, 'index.html');
  out.appendChild(iframe);

  document.querySelectorAll('.wxc-console-tab').forEach(x => x.classList.toggle('active', x.dataset.pane === 'preview'));
  shell.classList.add('wxc-preview-mode');
  editor.style.display = 'none';
  consolePanel.style.gridColumn = '2 / 4';
  previewing = false;
}

function closeVirtualPreview() {
  document.querySelector('.wxc-main')?.classList.remove('wxc-preview-mode');
  const editor = document.querySelector('.wxc-editor');
  const consolePanel = document.querySelector('.wxc-console');
  if (editor) editor.style.display = '';
  if (consolePanel) consolePanel.style.gridColumn = '';
  const out = document.querySelector('#out');
  if (out) out.innerHTML = '';
}

function install() {
  if (!active() || window.__WOLVEX_MULTIPAGE_PREVIEW_INSTALLED__) return;
  window.__WOLVEX_MULTIPAGE_PREVIEW_INSTALLED__ = true;
  document.addEventListener('click', async event => {
    const preview = event.target.closest?.('#preview, .wxc-console-tab[data-pane="preview"]');
    if (preview) {
      event.preventDefault();
      event.stopImmediatePropagation();
      await renderVirtualPreview();
      return;
    }
    const terminal = event.target.closest?.('.wxc-console-tab[data-pane="terminal"]');
    if (terminal) closeVirtualPreview();
  }, true);
}

window.addEventListener('hashchange', () => setTimeout(() => { if (active()) install(); else closeVirtualPreview(); }, 120));
document.addEventListener('DOMContentLoaded', install, { once: true });
setTimeout(install, 250);
