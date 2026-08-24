const ROUTE = '#/code';
let bound = false;
let timer = null;

const escAttr = (value = '') => String(value)
  .replace(/&/g, '&amp;')
  .replace(/"/g, '&quot;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

function active() {
  return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
}

function loadTree() {
  try {
    const raw = JSON.parse(localStorage.getItem('wolvex-code-tree-v1') || 'null');
    return raw?.projects?.length ? raw : null;
  } catch {
    return null;
  }
}

function currentProject(tree) {
  return tree?.projects?.find((p) => p.id === tree.activeProjectId) || tree?.projects?.[0] || null;
}

function pathFor(files, file) {
  const byId = new Map(files.map((x) => [x.id, x]));
  const parts = [file.name];
  let parent = file.parent_id ? byId.get(file.parent_id) : null;
  let guard = 0;
  while (parent && guard < 30) {
    parts.unshift(parent.name);
    parent = parent.parent_id ? byId.get(parent.parent_id) : null;
    guard += 1;
  }
  return parts.join('/');
}

function buildPreview(project) {
  const files = (project?.files || []).filter((f) => f.kind === 'file');
  const byPath = new Map(files.map((f) => [pathFor(project.files || [], f), f.content || '']));
  const htmlFile = files.find((f) => f.language === 'html' || /\.html?$/i.test(f.name));
  if (!htmlFile) {
    return '<!doctype html><html><body style="font-family:system-ui;padding:2rem"><h2>WOLVEX CODE</h2><p>No HTML entry file found.</p></body></html>';
  }

  let html = htmlFile.content || '<!doctype html><html><body></body></html>';
  const cssEntries = [...byPath.entries()].filter(([path]) => /\.css$/i.test(path));
  const jsEntries = [...byPath.entries()].filter(([path]) => /\.(?:js|mjs)$/i.test(path));
  const css = cssEntries.map(([, code]) => code).join('\n\n');
  const js = jsEntries.map(([, code]) => code).join('\n;\n');

  html = html.replace(/<link[^>]+href=["']([^"']+\.css)["'][^>]*>/gi, '');
  html = html.replace(/<script[^>]+src=["']([^"']+\.(?:js|mjs))["'][^>]*><\/script>/gi, '');

  const styleTag = css ? `<style data-wolvex-live-preview>${css}</style>` : '';
  const scriptTag = js ? `<script data-wolvex-live-preview>\n${js}\n<\/script>` : '';
  if (/<\/head>/i.test(html)) html = html.replace(/<\/head>/i, `${styleTag}</head>`);
  else html = `${styleTag}${html}`;
  if (/<\/body>/i.test(html)) html = html.replace(/<\/body>/i, `${scriptTag}</body>`);
  else html += scriptTag;
  return html;
}

function renderPreview() {
  if (!active()) return;
  const out = document.querySelector('#out');
  const tree = loadTree();
  if (!out || !tree) return;
  const project = currentProject(tree);
  if (!project) return;
  const html = buildPreview(project);
  out.innerHTML = `<iframe class="wxc-preview-frame wxc-live-preview" title="WOLVEX Live Preview" sandbox="allow-scripts allow-forms allow-modals" srcdoc="${escAttr(html)}"></iframe>`;
}

function bindPreview() {
  if (!active()) return;
  const tabs = [...document.querySelectorAll('.wxc-console-tab')];
  const previewTab = tabs.find((tab) => tab.dataset.pane === 'preview');
  const editor = document.querySelector('.wxc-code');
  if (!previewTab || !editor) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(bindPreview, 250);
    return;
  }
  if (!previewTab.dataset.wolvexLiveBound) {
    previewTab.dataset.wolvexLiveBound = '1';
    previewTab.addEventListener('click', () => {
      setTimeout(renderPreview, 0);
    });
  }
  if (!editor.dataset.wolvexLiveBound) {
    editor.dataset.wolvexLiveBound = '1';
    editor.addEventListener('input', () => {
      if (previewTab.classList.contains('active')) {
        setTimeout(renderPreview, 120);
      }
    });
  }
  if (!bound) {
    bound = true;
    renderPreview();
  }
}

window.addEventListener('hashchange', () => {
  bound = false;
  setTimeout(bindPreview, 50);
});
window.addEventListener('pageshow', () => {
  bound = false;
  setTimeout(bindPreview, 50);
});
document.addEventListener('DOMContentLoaded', bindPreview, { once: true });
setTimeout(bindPreview, 100);
