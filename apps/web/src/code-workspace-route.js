import { supabase } from './lib/supabase';

const ROUTE = '#/code';
const LOCAL_KEY = 'wolvex-code-tree-v2';
const SUPPORTED_LANGUAGES = new Set(['html', 'css', 'javascript']);
const TEMPLATES = {
  html: { name: 'index.html', content: '<!doctype html>\n<html>\n  <head>\n    <meta charset="utf-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1">\n    <title>WOLVEX</title>\n  </head>\n  <body>\n    <h1>Hello WOLVEX</h1>\n  </body>\n</html>' },
  css: { name: 'styles.css', content: 'body {\n  margin: 0;\n  min-height: 100vh;\n  display: grid;\n  place-items: center;\n  background: #050608;\n  color: white;\n  font-family: system-ui, sans-serif;\n}\nh1 { color: #9fdfff; }' },
  javascript: { name: 'script.js', content: 'document.addEventListener("DOMContentLoaded", () => {\n  console.log("WOLVEX JavaScript ready");\n});' }
};

let page = null;
let style = null;
let projects = [];
let activeProjectId = null;
let activeFileId = null;
let cloud = false;
let previewOpen = false;

const isActive = () => location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
const esc = (v = '') => String(v).replace(/[&<>\"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '\"':'&quot;', "'":'&#39;' }[c]));
const languageForName = name => ({ html:'html', htm:'html', css:'css', js:'javascript', mjs:'javascript' }[String(name).split('.').pop().toLowerCase()] || 'text');
const isSupportedFile = f => f?.kind === 'file' && SUPPORTED_LANGUAGES.has(f.language || languageForName(f.name));
const visibleFiles = p => (p?.files || []).filter(f => f.kind === 'folder' || isSupportedFile(f));
const project = () => projects.find(p => p.id === activeProjectId) || projects[0];
const file = () => {
  const p = project();
  const current = p?.files?.find(f => f.id === activeFileId && isSupportedFile(f));
  return current || p?.files?.find(isSupportedFile) || null;
};

function loadCss() {
  if (style) return;
  style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = '/src/code-page.css';
  document.head.appendChild(style);
}

function saveLocal() {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify({ projects, activeProjectId, activeFileId })); } catch {}
}

function filterWorkspaceFiles() {
  projects = projects.map(p => ({
    ...p,
    files: (p.files || []).filter(f => f.kind === 'folder' || isSupportedFile(f))
  }));
}

function loadLocal() {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null');
    if (raw?.projects?.length) {
      projects = raw.projects;
      activeProjectId = raw.activeProjectId || projects[0].id;
      activeFileId = raw.activeFileId || projects[0].files.find(isSupportedFile)?.id || null;
      filterWorkspaceFiles();
      return;
    }
  } catch {}
  const now = Date.now();
  projects = [{
    id: `local-${crypto.randomUUID()}`,
    name: 'WOLVEX PROJECT',
    files: Object.entries(TEMPLATES).map(([language, v], i) => ({ id: `local-${i}`, name: v.name, language, content: v.content, kind: 'file', parent_id: null, sort_order: i, created_at: now, updated_at: now }))
  }];
  activeProjectId = projects[0].id;
  activeFileId = projects[0].files[0].id;
  saveLocal();
}

async function loadCloud() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return false;
  const { data: ps, error: pe } = await supabase.from('code_projects').select('id,name,created_at,updated_at').eq('owner_id', session.user.id).order('updated_at', { ascending: false });
  if (pe || !ps?.length) return false;
  const ids = ps.map(p => p.id);
  const { data: fs, error: fe } = await supabase.from('code_files').select('id,project_id,name,language,content,sort_order,kind,parent_id,created_at,updated_at').in('project_id', ids).order('sort_order');
  if (fe) return false;
  projects = ps.map(p => ({ ...p, files: (fs || []).filter(f => f.project_id === p.id && (f.kind === 'folder' || isSupportedFile(f))) }));
  activeProjectId = projects[0]?.id || null;
  activeFileId = projects[0]?.files.find(isSupportedFile)?.id || null;
  cloud = true;
  saveLocal();
  return true;
}

async function ensureCloudProject() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return null;
  const p = await supabase.from('code_projects').insert({ owner_id: session.user.id, name: 'WOLVEX PROJECT' }).select().single();
  if (p.error) return null;
  const rows = Object.entries(TEMPLATES).map(([language, v], i) => ({ project_id: p.data.id, name: v.name, language, content: v.content, kind: 'file', parent_id: null, sort_order: i }));
  const f = await supabase.from('code_files').insert(rows).select();
  const created = { ...p.data, files: f.data || [] };
  projects = [created];
  activeProjectId = created.id;
  activeFileId = created.files.find(isSupportedFile)?.id || null;
  cloud = true;
  saveLocal();
  return created;
}

async function loadData() {
  loadLocal();
  const loaded = await loadCloud();
  if (!loaded) {
    const remote = await ensureCloudProject();
    if (!remote) cloud = false;
  }
}

async function persistFile(f) {
  if (!f || !isSupportedFile(f)) return;
  f.updated_at = new Date().toISOString();
  if (cloud && !String(f.id).startsWith('local-')) {
    await supabase.from('code_files').update({ name: f.name, language: f.language, content: f.content, parent_id: f.parent_id ?? null, sort_order: f.sort_order ?? 0, updated_at: f.updated_at }).eq('id', f.id);
    const p = project();
    if (p && !String(p.id).startsWith('local-')) await supabase.from('code_projects').update({ updated_at: f.updated_at }).eq('id', p.id);
  }
  saveLocal();
}

function pathFor(node, files) {
  const byId = new Map(files.map(x => [x.id, x]));
  const parts = [node.name];
  let parent = node.parent_id ? byId.get(node.parent_id) : null;
  let guard = 0;
  while (parent && guard < 50) {
    parts.unshift(parent.name);
    parent = parent.parent_id ? byId.get(parent.parent_id) : null;
    guard++;
  }
  return parts.join('/');
}

function buildPreviewHTML(p) {
  const allFiles = (p?.files || []).filter(isSupportedFile);
  const htmlFile = allFiles.find(f => f.language === 'html' || /\.html?$/i.test(f.name));
  if (!htmlFile) return '<!doctype html><html><body style="font-family:system-ui;padding:32px"><h2>WOLVEX CODE</h2><p>Create an HTML file to start the preview.</p></body></html>';
  const pathEntries = allFiles.map(f => [pathFor(f, p.files || []), f.content || '']);
  const css = pathEntries.filter(([path]) => /\.css$/i.test(path)).map(([, code]) => code).join('\n\n');
  const js = pathEntries.filter(([path]) => /\.(?:js|mjs)$/i.test(path)).map(([, code]) => code).join('\n;\n');
  let html = htmlFile.content || '<!doctype html><html><head></head><body></body></html>';
  html = html.replace(/<link\b[^>]*href=["'][^"']+\.css["'][^>]*>/gi, '');
  html = html.replace(/<script\b[^>]*src=["'][^"']+\.(?:js|mjs)["'][^>]*><\/script>/gi, '');
  const styleTag = css ? `<style data-wolvex-preview>${css}</style>` : '';
  const scriptTag = js ? `<script data-wolvex-preview>\n${js}\n<\/script>` : '';
  if (/<\/head>/i.test(html)) html = html.replace(/<\/head>/i, `${styleTag}</head>`); else html = `${styleTag}${html}`;
  if (/<\/body>/i.test(html)) html = html.replace(/<\/body>/i, `${scriptTag}</body>`); else html += scriptTag;
  return html;
}

function renderPreview() {
  const out = page?.querySelector('#out');
  const p = project();
  if (!out || !p) return;
  const html = buildPreviewHTML(p);
  out.innerHTML = `<iframe class="wxc-preview-frame wxc-live-preview" title="WOLVEX Live Preview" sandbox="allow-scripts allow-forms allow-modals" srcdoc="${esc(html)}"></iframe>`;
}

function outputTerminal() {
  const out = page?.querySelector('#out');
  if (!out) return;
  const p = project();
  const f = file();
  out.innerHTML = `<div class="wxc-console-line"><span class="wxc-prompt">$</span><span>WOLVEX CODE</span></div><div class="wxc-console-line"><span class="wxc-prompt">›</span><span>${esc(p?.name || 'PROJECT')} loaded from ${cloud ? 'Supabase Cloud' : 'local storage'}.</span></div><div class="wxc-console-line"><span class="wxc-prompt">›</span><span>${esc(f?.name || 'No file')} active.</span></div><div class="wxc-console-line"><span class="wxc-prompt">›</span><span>HTML + CSS + JavaScript Live Preview is enabled.</span></div>`;
}

function nodeRow(n, depth) {
  const activeMark = n.id === activeFileId && isSupportedFile(n) ? ' active' : '';
  return `<div class="wxc-tree-row${activeMark}" style="padding-left:${14 + depth * 18}px"><button class="wxc-node-open" data-id="${esc(n.id)}" data-kind="${n.kind}">${n.kind === 'folder' ? '▸' : '•'} <span>${esc(n.name)}</span></button><button class="wxc-node-action" data-act="rename" data-id="${esc(n.id)}">✎</button><button class="wxc-node-action" data-act="delete" data-id="${esc(n.id)}">×</button>${isSupportedFile(n) ? `<button class="wxc-node-action" data-act="duplicate" data-id="${esc(n.id)}">⧉</button>` : ''}</div>`;
}

function treeHTML() {
  const p = project();
  if (!p) return '<div class="wxc-empty-tree">No project.</div>';
  const visible = visibleFiles(p);
  const out = [];
  const walk = (parentId, depth) => visible.filter(x => (x.parent_id ?? null) === (parentId ?? null)).sort((a,b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).forEach(n => { out.push(nodeRow(n, depth)); if (n.kind === 'folder') walk(n.id, depth + 1); });
  walk(null, 0);
  return out.join('') || '<div class="wxc-empty-tree">No web files yet.</div>';
}

function render() {
  if (!isActive()) { page?.remove(); page = null; document.documentElement.style.overflow = ''; return; }
  loadCss();
  page?.remove();
  document.documentElement.style.overflow = 'hidden';
  const p = project();
  const f = file();
  page = document.createElement('main');
  page.id = 'wolvex-code-page';
  page.innerHTML = `<div class="wxc-shell${previewOpen ? ' preview-mode' : ''}"><header class="wxc-header"><div class="wxc-brand"><div class="wxc-mark">&lt;/&gt;</div><div class="wxc-title"><strong>WOLVEX CODE</strong><span>HTML · CSS · JAVASCRIPT</span></div></div><div class="wxc-header-actions"><div class="wxc-language-strip"><span class="active html">HTML</span><span class="active css">CSS</span><span class="active js">JAVASCRIPT</span></div><button class="wxc-tool" id="newp">＋ PROJECT</button><button class="wxc-tool" id="newf">＋ FILE</button><button class="wxc-tool" id="newd">＋ FOLDER</button><button class="wxc-tool" id="save">SAVE</button><button class="wxc-tool accent" id="preview">${previewOpen ? 'LIVE PREVIEW' : 'PREVIEW'}</button><span class="wxc-pill">${cloud ? 'CLOUD SYNC ON' : 'LOCAL FALLBACK'}</span><button class="wxc-pill" id="back">← BACK</button></div></header><section class="wxc-main"><aside class="wxc-panel wxc-sidebar"><div class="wxc-side-head"><div class="wxc-section-label">PROJECTS</div><select id="ps" class="wxc-project-select">${projects.map(x => `<option value="${esc(x.id)}" ${x.id === activeProjectId ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div><div class="wxc-tree-head"><span>EXPLORER</span><span>${esc(p?.name || 'PROJECT')}</span></div><div class="wxc-tree">${treeHTML()}</div><div class="wxc-project"><button class="wxc-project-item" id="rename-project">✎ Rename project</button><button class="wxc-project-item danger" id="delete-project">⌫ Delete project</button></div><div class="wxc-status">STATUS · <strong>${cloud ? 'SUPABASE CLOUD' : 'LOCAL ONLY'}</strong></div></aside><section class="wxc-panel wxc-editor"><div class="wxc-editor-top"><div class="wxc-tabs"><button class="wxc-editor-tab active"><span class="wxc-file-dot"></span>${esc(f?.name || 'NO FILE SELECTED')}</button></div><span class="wxc-editor-note">${cloud ? 'CLOUD PROJECT · READY' : 'LOCAL PROJECT · READY'}</span></div><div class="wxc-editor-body"><div class="wxc-gutter"></div><textarea class="wxc-code" spellcheck="false" ${f ? '' : 'disabled'}>${esc(f?.content || '')}</textarea></div><footer class="wxc-editor-footer"><span>Ln 1, Col 1</span><span>${esc(f?.name || '—')}</span><span>UTF-8</span><span>Spaces: 2</span></footer></section><aside class="wxc-panel wxc-console"><div class="wxc-console-head"><span>${previewOpen ? 'LIVE PREVIEW' : 'WORKSPACE'}</span><div><button class="wxc-console-tab ${!previewOpen ? 'active' : ''}" data-pane="terminal">TERMINAL</button><button class="wxc-console-tab ${previewOpen ? 'active' : ''}" data-pane="preview">PREVIEW</button></div></div><div class="wxc-console-body" id="out"></div></aside></section><div class="wxc-bottom"><span><b class="wxc-dot"></b> WEB WORKSPACE</span><span>${esc(p?.name || 'PROJECT')} · ${cloud ? 'CLOUD' : 'LOCAL'}</span><span id="chars">${(f?.content || '').length} chars</span></div></div>`;
  document.body.appendChild(page);
  bind();
  previewOpen ? renderPreview() : outputTerminal();
  gutter();
}

function bind() {
  const editor = page.querySelector('.wxc-code');
  editor?.addEventListener('input', () => { const f = file(); if (!f) return; f.content = editor.value; persistFile(f); gutter(); if (previewOpen) renderPreview(); });
  editor?.addEventListener('keyup', meta);
  editor?.addEventListener('click', meta);
  editor?.addEventListener('scroll', gutter);
  editor?.addEventListener('keydown', e => { if (e.key !== 'Tab') return; e.preventDefault(); const s = editor.selectionStart; editor.value = editor.value.slice(0, s) + '  ' + editor.value.slice(editor.selectionEnd); editor.selectionStart = editor.selectionEnd = s + 2; const f = file(); if (f) { f.content = editor.value; persistFile(f); } if (previewOpen) renderPreview(); gutter(); });
  page.querySelectorAll('.wxc-node-open').forEach(btn => btn.onclick = () => { if (btn.dataset.kind === 'file') { const next = project().files.find(f => f.id === btn.dataset.id); if (!isSupportedFile(next)) return; activeFileId = btn.dataset.id; saveLocal(); render(); } });
  page.querySelectorAll('.wxc-node-action').forEach(btn => btn.onclick = e => { e.stopPropagation(); const id = btn.dataset.id; const act = btn.dataset.act; if (act === 'rename') renameNode(id); else if (act === 'delete') deleteNode(id); else duplicateFile(id); });
  page.querySelector('#newp').onclick = async () => { const name = prompt('Project name', 'New WOLVEX Project'); if (name?.trim()) { await createProject(name.trim()); render(); } };
  page.querySelector('#newf').onclick = async () => { const name = prompt('File name', 'index.html'); if (name?.trim()) { const lang = languageForName(name.trim()); if (!SUPPORTED_LANGUAGES.has(lang)) return toast('ONLY HTML, CSS AND JAVASCRIPT ARE SUPPORTED HERE'); await createFile(name.trim()); render(); } };
  page.querySelector('#newd').onclick = async () => { const name = prompt('Folder name', 'new-folder'); if (name?.trim()) { await createFolder(name.trim()); render(); } };
  page.querySelector('#save').onclick = async () => { const f = file(); if (f) await persistFile(f); toast(cloud ? 'WEB PROJECT SYNCED' : 'WEB PROJECT SAVED LOCALLY'); };
  page.querySelector('#preview').onclick = () => { previewOpen = !previewOpen; render(); };
  page.querySelector('#ps').onchange = e => { activeProjectId = e.target.value; activeFileId = project().files.find(isSupportedFile)?.id || null; previewOpen = false; saveLocal(); render(); };
  page.querySelector('#rename-project').onclick = async () => { const p = project(); const name = prompt('Rename project', p.name); if (!name?.trim()) return; p.name = name.trim(); p.updated_at = new Date().toISOString(); if (cloud) await supabase.from('code_projects').update({ name: p.name, updated_at: p.updated_at }).eq('id', p.id); saveLocal(); render(); };
  page.querySelector('#delete-project').onclick = async () => { const p = project(); if (projects.length < 2) return toast('KEEP AT LEAST ONE PROJECT'); if (!confirm(`Delete ${p.name}?`)) return; if (cloud) await supabase.from('code_projects').delete().eq('id', p.id); projects = projects.filter(x => x.id !== p.id); activeProjectId = projects[0].id; activeFileId = projects[0].files.find(isSupportedFile)?.id || null; previewOpen = false; saveLocal(); render(); };
  page.querySelectorAll('.wxc-console-tab').forEach(btn => btn.onclick = () => { previewOpen = btn.dataset.pane === 'preview'; render(); });
  page.querySelector('#back').onclick = () => { previewOpen = false; location.hash = '#/home'; };
}

async function createProject(name) {
  if (cloud) { const { data: { session } } = await supabase.auth.getSession(); const r = await supabase.from('code_projects').insert({ owner_id: session.user.id, name }).select().single(); if (!r.error) { const rows = Object.entries(TEMPLATES).map(([language, v], i) => ({ project_id: r.data.id, name: v.name, language, content: v.content, kind: 'file', parent_id: null, sort_order: i })); const f = await supabase.from('code_files').insert(rows).select(); const p = { ...r.data, files: f.data || [] }; projects.unshift(p); activeProjectId = p.id; activeFileId = p.files.find(isSupportedFile)?.id || null; saveLocal(); return; } }
  const p = { id: `local-${crypto.randomUUID()}`, name, files: Object.entries(TEMPLATES).map(([language, v], i) => ({ id: `local-${crypto.randomUUID()}`, name: v.name, language, content: v.content, kind: 'file', parent_id: null, sort_order: i })) }; projects.unshift(p); activeProjectId = p.id; activeFileId = p.files[0].id; saveLocal();
}

async function createFile(name, parentId = null) {
  const p = project();
  const language = languageForName(name);
  if (!SUPPORTED_LANGUAGES.has(language)) return;
  if (cloud) { const r = await supabase.from('code_files').insert({ project_id: p.id, name, language, content: '', kind: 'file', parent_id: parentId, sort_order: p.files.length }).select().single(); if (!r.error) { p.files.push(r.data); activeFileId = r.data.id; saveLocal(); return; } }
  const f = { id: `local-${crypto.randomUUID()}`, name, language, content: '', kind: 'file', parent_id: parentId, sort_order: p.files.length }; p.files.push(f); activeFileId = f.id; saveLocal();
}

async function createFolder(name, parentId = null) { const p = project(); if (cloud) { const r = await supabase.from('code_files').insert({ project_id: p.id, name, language: 'folder', content: '', kind: 'folder', parent_id: parentId, sort_order: p.files.length }).select().single(); if (!r.error) { p.files.push(r.data); saveLocal(); return; } } p.files.push({ id: `local-${crypto.randomUUID()}`, name, language: 'folder', content: '', kind: 'folder', parent_id: parentId, sort_order: p.files.length }); saveLocal(); }

async function renameNode(id) { const n = project().files.find(x => x.id === id); if (!n) return; const name = prompt(n.kind === 'folder' ? 'Rename folder' : 'Rename file', n.name); if (!name?.trim()) return; const language = n.kind === 'file' ? languageForName(name) : 'folder'; if (n.kind === 'file' && !SUPPORTED_LANGUAGES.has(language)) return toast('ONLY HTML, CSS AND JAVASCRIPT ARE SUPPORTED HERE'); n.name = name.trim(); n.language = language; if (cloud) await supabase.from('code_files').update({ name: n.name, language: n.language, updated_at: new Date().toISOString() }).eq('id', n.id); saveLocal(); render(); }

async function deleteNode(id) { const all = project().files; const root = all.find(x => x.id === id); if (!root || !confirm(`Delete ${root.name}?`)) return; const ids = new Set([id]); let changed = true; while (changed) { changed = false; all.forEach(x => { if (x.parent_id && ids.has(x.parent_id) && !ids.has(x.id)) { ids.add(x.id); changed = true; } }); } if (cloud) await supabase.from('code_files').delete().in('id', [...ids]); project().files = all.filter(x => !ids.has(x.id)); if (ids.has(activeFileId)) activeFileId = project().files.find(isSupportedFile)?.id || null; saveLocal(); render(); }

async function duplicateFile(id) { const source = project().files.find(x => x.id === id && isSupportedFile(x)); if (!source) return; await createFile(source.name.replace(/(\.[^.]+)?$/, '-copy$1'), source.parent_id); const target = file(); if (target) { target.content = source.content; await persistFile(target); } render(); }

function gutter() { const a = page?.querySelector('.wxc-code'); const g = page?.querySelector('.wxc-gutter'); if (!a || !g) return; g.innerHTML = Array.from({ length: Math.max(1, a.value.split('\n').length) }, (_, i) => `<span>${i + 1}</span>`).join(''); g.scrollTop = a.scrollTop; meta(); }
function meta() { const a = page?.querySelector('.wxc-code'); if (!a) return; const before = a.value.slice(0, a.selectionStart); const line = before.split('\n').length; const col = before.length - (before.lastIndexOf('\n') + 1) + 1; page.querySelector('.wxc-editor-footer span').textContent = `Ln ${line}, Col ${col}`; page.querySelector('#chars').textContent = `${a.value.length} chars`; }
function toast(text) { const el = document.createElement('div'); el.className = 'wxc-toast'; el.textContent = text; page?.appendChild(el); setTimeout(() => el.remove(), 1700); }
async function boot() { await loadData(); if (!projects.length) loadLocal(); render(); }
window.addEventListener('hashchange', () => { previewOpen = false; render(); });
window.addEventListener('pageshow', () => { if (isActive()) render(); });
document.addEventListener('DOMContentLoaded', boot, { once: true });