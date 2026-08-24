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
  const raw = String(path || '')
    .split('#')[0]
    .split('?')[0]
    .replace(/^\.\//, '')
    .replace(/^\//, '');
  const stack = [];
  for (const part of raw.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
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

function stripManagedLinks(doc) {
  doc.querySelectorAll('link[rel="stylesheet"], script[src]').forEach(node => node.remove());
}

function buildHeadHTML(doc, title) {
  const head = doc.head.cloneNode(true);
  stripManagedLinks(head);
  head.querySelectorAll('script').forEach(node => node.remove());
  if (title && !head.querySelector('title')) {
    const titleNode = head.ownerDocument.createElement('title');
    titleNode.textContent = title;
    head.appendChild(titleNode);
  }
  return head.innerHTML;
}

function createExecutableScript(doc, code, attributes = {}) {
  const script = doc.createElement('script');
  Object.entries(attributes).forEach(([key, value]) => script.setAttribute(key, value));
  script.textContent = String(code || '');
  return script;
}

function preparePage(entry, files) {
  const source = entry?.content || '<!doctype html><html><head></head><body></body></html>';
  const parsed = new DOMParser().parseFromString(source, 'text/html');
  const htmlPath = pathFor(entry, files);

  const css = files
    .filter(isCss)
    .map(f => `/* ${pathFor(f, files)} */\n${f.content || ''}`)
    .join('\n\n');

  const projectJs = files
    .filter(isJs)
    .map(f => `// ${pathFor(f, files)}\n${f.content || ''}`)
    .join('\n;\n');

  const headHTML = buildHeadHTML(parsed, parsed.title || entry.name);
  const bodyHTML = parsed.body?.innerHTML || '';
  return { htmlPath, headHTML, bodyHTML, css, projectJs };
}

function buildRuntimeScript(files, initialPath) {
  const serializable = files
    .filter(f => f.kind === 'file')
    .map(f => ({
      path: pathFor(f, files),
      name: f.name,
      content: f.content || '',
      language: f.language || ''
    }));
  const payload = JSON.stringify(serializable).replace(/<\//g, '<\\/');

  return `
<script id="wolvex-runtime" data-wolvex-runtime>
(() => {
  const FILES = ${payload};
  const MAP = new Map(FILES.map(file => [file.path, file]));
  let CURRENT = ${JSON.stringify(normalizePath(initialPath))};

  const normalize = (path) => {
    const raw = String(path || '').split('#')[0].split('?')[0].replace(/^\\.\\//, '').replace(/^\\//, '');
    const parts = [];
    for (const part of raw.split('/')) {
      if (!part || part === '.') continue;
      if (part === '..') parts.pop();
      else parts.push(part);
    }
    return parts.join('/') || 'index.html';
  };

  const resolve = (fromPath, target) => {
    const href = String(target || '').trim();
    if (!href || /^(?:[a-z][a-z0-9+.-]*:|\\/\\/|data:|blob:|#)/i.test(href)) return null;
    const base = fromPath.split('/').slice(0, -1);
    return normalize(href.startsWith('/') ? href : [...base, href].join('/'));
  };

  const filesOfLanguage = (language, extension) =>
    FILES.filter(file => file.language === language || (extension && new RegExp(extension, 'i').test(file.name)))
      .map(file => file.content || '')
      .join('\\n;\\n');

  const runProjectJavaScript = () => {
    const source = filesOfLanguage('javascript', '\\\\.(?:js|mjs)$');
    if (!source.trim()) return;
    const script = document.createElement('script');
    script.setAttribute('data-wolvex-user-js', '1');
    script.textContent = source;
    document.body.appendChild(script);
  };

  const dispatchReadyEvents = () => {
    try { document.dispatchEvent(new Event('DOMContentLoaded', { bubbles: true })); } catch {}
    try { window.dispatchEvent(new Event('load')); } catch {}
  };

  const wireLinks = () => {
    document.querySelectorAll('a[href]').forEach(anchor => {
      if (anchor.dataset.wolvexBound === '1') return;
      anchor.dataset.wolvexBound = '1';
      anchor.addEventListener('click', event => {
        const href = anchor.getAttribute('href') || '';
        const target = resolve(CURRENT, href);
        if (!target || !MAP.has(target)) return;
        event.preventDefault();
        event.stopPropagation();
        navigate(target, true);
      });
    });
  };

  const render = (targetPath) => {
    const normalized = normalize(targetPath);
    const entry = MAP.get(normalized) || MAP.get('index.html');
    if (!entry) return false;

    CURRENT = normalize(entry.path);
    const page = ${JSON.stringify(files)};
    const htmlSource = entry.content || '<!doctype html><html><head></head><body></body></html>';
    const parsed = new DOMParser().parseFromString(htmlSource, 'text/html');

    document.querySelectorAll('script[data-wolvex-user-js]').forEach(node => node.remove());
    document.title = parsed.title || entry.name || 'WOLVEX';
    document.head.innerHTML = ${JSON.stringify('<meta name="viewport" content="width=device-width, initial-scale=1">')};

    const css = filesOfLanguage('css', '\\\\.css$');
    if (css.trim()) {
      const style = document.createElement('style');
      style.setAttribute('data-wolvex-user-css', '1');
      style.textContent = css;
      document.head.appendChild(style);
    }

    document.body.innerHTML = parsed.body?.innerHTML || '';
    runProjectJavaScript();
    wireLinks();
    dispatchReadyEvents();
    return true;
  };

  const navigate = (targetPath, push) => {
    if (!render(targetPath)) return;
    if (push) history.pushState({ wolvexPath: CURRENT }, '', '#' + CURRENT);
    window.__WOLVEX_CURRENT__ = CURRENT;
  };

  window.addEventListener('popstate', () => {
    const path = history.state?.wolvexPath || 'index.html';
    render(path);
  });

  window.__WOLVEX_CURRENT__ = CURRENT;
  window.__WOLVEX_NAVIGATE__ = (path) => navigate(path, true);
  window.__WOLVEX_PREVIEW_READY__ = () => wireLinks();
  wireLinks();
})();
</script>`;
}

function compose(files, requestedPath = 'index.html') {
  const map = fileMap(files);
  const requested = normalizePath(requestedPath);
  const target = map.get(requested) || [...map.values()].find(isHtml);
  if (!target) {
    return '<!doctype html><html><body><h2>WOLVEX CODE</h2><p>Create an HTML page in the project.</p></body></html>';
  }

  const prepared = preparePage(target, files);
  const runtime = buildRuntimeScript(files, prepared.htmlPath);
  const cssTag = prepared.css ? `<style data-wolvex-user-css>${prepared.css}</style>` : '';
  const jsTag = prepared.projectJs ? `<script data-wolvex-user-js>${prepared.projectJs}</script>` : '';

  return `<!doctype html><html><head>${prepared.headHTML}${cssTag}${runtime}</head><body>${prepared.bodyHTML}${jsTag}</body></html>`;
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
