import { supabase } from './lib/supabase';

const ROUTE = '#/code';
const STORAGE_KEY = 'wolvex-code-tree-v2';
let previewing = false;
let lastProjectId = null;
let lastFiles = [];

const active = () => location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
const isHtml = (f) => f?.kind === 'file' && (f.language === 'html' || /\.html?$/i.test(f.name || ''));
const isCss = (f) => f?.kind === 'file' && (f.language === 'css' || /\.css$/i.test(f.name || ''));
const isJs = (f) => f?.kind === 'file' && (f.language === 'javascript' || /\.(?:js|mjs)$/i.test(f.name || ''));
const esc = (value = '') => String(value).replace(/[&<>\"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '\"':'&quot;', "'":'&#39;' }[c]));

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
    .eq('kind', 'file')
    .order('sort_order', { ascending: true });
  if (error) return [];
  return data || [];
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
  return parts.join('/');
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

function resolveAsset(fromPath, target) {
  const cleanTarget = String(target || '').trim();
  if (!cleanTarget || /^(?:[a-z]+:|\/\/|data:|blob:|#)/i.test(cleanTarget)) return cleanTarget;
  if (cleanTarget.startsWith('/')) return normalizePath(cleanTarget);
  const base = fromPath.split('/').slice(0, -1);
  return normalizePath([...base, cleanTarget].join('/'));
}

function fileMap(files) {
  const map = new Map();
  for (const f of files) {
    const path = pathFor(f, files);
    map.set(normalizePath(path), f);
    map.set(normalizePath(f.name), f);
  }
  return map;
}

function inlineCss(files, currentPath, map) {
  const cssFiles = files.filter(isCss);
  return cssFiles.map(f => {
    const path = normalizePath(pathFor(f, files));
    return `/* ${path} */\n${f.content || ''}`;
  }).join('\n\n');
}

function inlineJs(files, map) {
  return files.filter(isJs).map(f => `// ${normalizePath(pathFor(f, files))}\n${f.content || ''}`).join('\n;\n');
}

function addVirtualRuntime(html, files, currentPath) {
  const safeFiles = files.map(f => ({
    path: normalizePath(pathFor(f, files)),
    name: f.name,
    kind: f.kind,
    language: f.language,
    content: f.content || ''
  }));
  const payload = JSON.stringify(safeFiles).replace(/<\//g, '<\\/');
  const runtime = `<script data-wolvex-runtime>(function(){
const FILES=${payload};
const MAP=new Map(FILES.map(f=>[f.path,f]));
const CURRENT=${JSON.stringify(normalizePath(currentPath))};
const normalize=p=>{const s=String(p||'').split('#')[0].split('?')[0].replace(/^\\.\\//,'').replace(/^\\//,'');const a=[];for(const x of s.split('/')){if(!x||x==='.')continue;if(x==='..')a.pop();else a.push(x)}return a.join('/')||'index.html'};
const resolve=(base,target)=>{target=String(target||'').trim();if(!target||/^(?:[a-z]+:|\\/\\/|data:|blob:|#)/i.test(target))return target;const parts=base.split('/').slice(0,-1);return normalize(target.startsWith('/')?target:[...parts,target].join('/'))};
const escapeAttr=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\"/g,'&quot;');
const pageHTML=(path)=>{const f=MAP.get(normalize(path));return f?.content||null};
const rebuild=async(path,addHistory=true)=>{const normalized=normalize(path);const f=MAP.get(normalized)||MAP.get('index.html');if(!f)return;let html=f.content||'';const css=FILES.filter(x=>x.language==='css'||/\\.css$/i.test(x.name)).map(x=>x.content||'').join('\\n\\n');const js=FILES.filter(x=>x.language==='javascript'||/\\.(?:js|mjs)$/i.test(x.name)).map(x=>x.content||'').join('\\n;\\n');html=html.replace(/<link\\b[^>]*href=[\"'][^\"']+\\.css[\"'][^>]*>/gi,'').replace(/<script\\b[^>]*src=[\"'][^\"']+\\.(?:js|mjs)[\"'][^>]*><\\/script>/gi,'');const style=css?'<style data-wolvex-preview>'+css+'</style>':'';const script=js?'<script data-wolvex-preview>\\n'+js+'\\n<\\/script>':'';if(/<\\/head>/i.test(html))html=html.replace(/<\\/head>/i,style+'</head>');else html=style+html;if(/<\\/body>/i.test(html))html=html.replace(/<\\/body>/i,script+'</body>');else html+=script;document.open();document.write(html);document.close();setTimeout(()=>wire(),0);if(addHistory)history.pushState({wolvexPath:normalized},'',location.href.split('#')[0]+'#'+normalized)};
const wire=()=>{document.querySelectorAll('a[href]').forEach(a=>{a.addEventListener('click',e=>{const href=a.getAttribute('href')||'';if(/^(?:https?:|mailto:|tel:|javascript:|#)/i.test(href))return;const target=resolve(window.__WOLVEX_CURRENT__||CURRENT,href);if(MAP.has(target)){e.preventDefault();window.__WOLVEX_CURRENT__=target;rebuild(target,true)}})});window.__WOLVEX_CURRENT__=CURRENT;};
window.addEventListener('popstate',()=>{const path=(location.hash||'').replace(/^#/,'')||'index.html';window.__WOLVEX_CURRENT__=normalize(path);rebuild(window.__WOLVEX_CURRENT__,false)});
window.__WOLVEX_BOOT__=()=>wire();window.__WOLVEX_CURRENT__=CURRENT;
})();</script>`;
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, `${runtime}</body>`);
  return `${runtime}${html}`;
}

function compose(files, requestedPath = 'index.html') {
  const map = fileMap(files);
  const path = normalizePath(requestedPath);
  const target = map.get(path) || files.find(isHtml);
  if (!target) return '<!doctype html><html><body><h2>WOLVEX CODE</h2><p>Create an HTML page in the project.</p></body></html>';
  let html = target.content || '<!doctype html><html><head></head><body></body></html>';
  const currentPath = normalizePath(pathFor(target, files));
  html = html.replace(/<link\b[^>]*href=["'][^"']+\.css["'][^>]*>/gi, '');
  html = html.replace(/<script\b[^>]*src=["'][^"']+\.(?:js|mjs)["'][^>]*><\/script>/gi, '');
  const css = inlineCss(files, currentPath, map);
  const js = inlineJs(files, map);
  if (css) html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `<style data-wolvex-preview>${css}</style></head>`) : `<style data-wolvex-preview>${css}</style>${html}`;
  if (js) html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `<script data-wolvex-preview>\n${js}\n<\/script></body>`) : `${html}<script data-wolvex-preview>\n${js}\n<\/script>`;
  return addVirtualRuntime(html, files, currentPath);
}

async function renderVirtualPreview(buttonEvent) {
  if (!active() || previewing) return;
  const projectId = currentProjectId();
  if (!projectId) return;
  const files = await loadProjectFiles(projectId);
  if (!files.length) return;
  lastProjectId = projectId;
  lastFiles = files;
  const htmlFiles = files.filter(isHtml);
  if (!htmlFiles.length) return;

  const pane = document.querySelector('.wxc-console');
  const out = document.querySelector('#out');
  if (!out || !pane) return;
  previewing = true;
  out.innerHTML = '';
  const iframe = document.createElement('iframe');
  iframe.className = 'wxc-preview-frame wxc-live-preview wxc-db-preview';
  iframe.title = 'WOLVEX Database Preview';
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
  const shell = document.querySelector('.wxc-main');
  if (shell) shell.classList.add('wxc-preview-mode');
  const editor = document.querySelector('.wxc-editor');
  const consolePanel = document.querySelector('.wxc-console');
  if (editor && consolePanel) {
    editor.style.display = 'none';
    consolePanel.style.gridColumn = '2 / 4';
  }
  previewing = false;
}

function closeVirtualPreview() {
  const shell = document.querySelector('.wxc-main');
  const editor = document.querySelector('.wxc-editor');
  const consolePanel = document.querySelector('.wxc-console');
  if (shell) shell.classList.remove('wxc-preview-mode');
  if (editor) editor.style.display = '';
  if (consolePanel) consolePanel.style.gridColumn = '';
  const out = document.querySelector('#out');
  if (out) out.innerHTML = '';
}

function install() {
  if (!active()) return;
  document.addEventListener('click', async (event) => {
    const target = event.target.closest?.('#preview, .wxc-console-tab[data-pane="preview"]');
    if (target) {
      event.preventDefault();
      event.stopImmediatePropagation();
      await renderVirtualPreview(event);
      return;
    }
    const terminal = event.target.closest?.('.wxc-console-tab[data-pane="terminal"]');
    if (terminal) {
      closeVirtualPreview();
    }
  }, true);
}

window.addEventListener('hashchange', () => setTimeout(() => { if (active()) install(); else closeVirtualPreview(); }, 120));
document.addEventListener('DOMContentLoaded', install, { once: true });
setTimeout(install, 250);
