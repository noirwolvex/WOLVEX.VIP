const ROUTE = '#/code';
const PYODIDE_VERSION = '0.314.0';
const PYODIDE_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
let bootTimer = null;
let worker = null;
let running = false;

const active = () => location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);

function esc(text = '') {
  return String(text).replace(/[&<>\"']/g, (c) => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'
  })[c]);
}

function loadTree() {
  try { return JSON.parse(localStorage.getItem('wolvex-code-tree-v1') || 'null'); }
  catch { return null; }
}

function currentFile() {
  const tree = loadTree();
  const project = tree?.projects?.find((p) => p.id === tree.activeProjectId) || tree?.projects?.[0];
  if (!project) return null;
  return project.files?.find((f) => f.id === tree.activeFileId && f.kind === 'file')
    || project.files?.find((f) => f.kind === 'file');
}

function outNode() { return document.querySelector('#out'); }

function showTerminal(message, mode = 'info') {
  const out = outNode();
  if (!out) return;
  const cls = mode === 'error' ? 'wxc-run-error' : mode === 'ok' ? 'wxc-run-ok' : 'wxc-run-info';
  out.innerHTML = `<div class="wxc-run-terminal ${cls}">${message}</div>`;
}

function ensureRunButton() {
  if (!active()) return false;
  const actions = document.querySelector('.wxc-header-actions');
  if (!actions) return false;
  if (!document.querySelector('#wxc-run-python')) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'wxc-run-python';
    btn.className = 'wxc-tool wxc-run-button';
    btn.textContent = '▶ RUN';
    actions.insertBefore(btn, actions.querySelector('#preview') || actions.firstChild);
    btn.addEventListener('click', runPython);
  }
  return true;
}

function setRunning(value) {
  running = value;
  const btn = document.querySelector('#wxc-run-python');
  if (btn) {
    btn.disabled = value;
    btn.textContent = value ? '■ RUNNING' : '▶ RUN';
    btn.classList.toggle('is-running', value);
  }
}

function stopWorker() {
  if (worker) worker.terminate();
  worker = null;
  setRunning(false);
}

function makeWorker() {
  const code = `
    const PYODIDE_BASE = ${JSON.stringify(PYODIDE_BASE)};
    let pyodide;
    self.onmessage = async (event) => {
      const { type, code } = event.data || {};
      if (type !== 'run') return;
      try {
        if (!pyodide) {
          self.postMessage({type:'status', message:'Loading Python runtime…'});
          const mod = await import(PYODIDE_BASE + 'pyodide.mjs');
          pyodide = await mod.loadPyodide({ indexURL: PYODIDE_BASE });
          pyodide.setStdout({ batched: (msg) => self.postMessage({type:'stdout', message: String(msg)}) });
          pyodide.setStderr({ batched: (msg) => self.postMessage({type:'stderr', message: String(msg)}) });
        }
        pyodide.globals.set('__wolvex_code__', code);
        await pyodide.runPythonAsync(`exec(compile(__wolvex_code__, '<wolvex>', 'exec'), {'__name__':'__main__'})`);
        self.postMessage({type:'done'});
      } catch (error) {
        self.postMessage({type:'error', message: error?.message || String(error)});
      }
    };
  `;
  const blob = new Blob([code], { type: 'text/javascript' });
  return new Worker(URL.createObjectURL(blob), { type: 'module' });
}

async function runPython() {
  if (running || !active()) return;
  const file = currentFile();
  if (!file) return showTerminal('<b>WOLVEX RUNNER</b><br>No active file.', 'error');
  if (file.language !== 'python' && !/\\.py$/i.test(file.name)) {
    return showTerminal('<b>PYTHON RUNNER</b><br>Select a <code>.py</code> file to run.', 'error');
  }

  stopWorker();
  setRunning(true);
  showTerminal(`<b>WOLVEX PYTHON RUNNER</b><br>▶ ${esc(file.name)}<br><span>Starting isolated browser worker…</span>`);
  worker = makeWorker();

  const timeout = setTimeout(() => {
    stopWorker();
    showTerminal('<b>RUN TIMEOUT</b><br>Process exceeded the 5 second execution limit and was terminated.', 'error');
  }, 5000);

  worker.onmessage = (event) => {
    const data = event.data || {};
    if (data.type === 'status') {
      showTerminal(`<b>WOLVEX PYTHON RUNNER</b><br>▶ ${esc(file.name)}<br><span>${esc(data.message)}</span>`);
      return;
    }
    if (data.type === 'stdout' || data.type === 'stderr') {
      const out = outNode();
      if (!out) return;
      const tag = data.type === 'stderr' ? 'wxc-run-stderr' : 'wxc-run-stdout';
      out.insertAdjacentHTML('beforeend', `<div class="wxc-run-line ${tag}">${esc(data.message)}</div>`);
      return;
    }
    if (data.type === 'error') {
      clearTimeout(timeout);
      setRunning(false);
      showTerminal(`<b>PYTHON ERROR</b><br><pre>${esc(data.message)}</pre>`, 'error');
      stopWorker();
      return;
    }
    if (data.type === 'done') {
      clearTimeout(timeout);
      setRunning(false);
      const out = outNode();
      if (out) out.insertAdjacentHTML('beforeend', '<div class="wxc-run-ok">Process exited with code 0.</div>');
      stopWorker();
    }
  };

  worker.onerror = (error) => {
    clearTimeout(timeout);
    setRunning(false);
    showTerminal(`<b>RUNNER ERROR</b><br>${esc(error?.message || 'Worker failed.')}`, 'error');
    stopWorker();
  };

  worker.postMessage({ type: 'run', code: file.content || '' });
}

function bind() {
  if (!active()) return;
  ensureRunButton();
  if (!document.querySelector('#wxc-python-runner-styles')) {
    const style = document.createElement('style');
    style.id = 'wxc-python-runner-styles';
    style.textContent = `
      #wxc-run-python{border-color:rgba(159,223,255,.28);color:#9fdfff;background:rgba(159,223,255,.06)}
      #wxc-run-python:hover{box-shadow:0 0 28px rgba(159,223,255,.13)}
      #wxc-run-python:disabled{opacity:.7;cursor:wait;transform:none}
      #wxc-run-python.is-running{border-color:rgba(244,211,94,.32);color:#f4d35e;background:rgba(244,211,94,.05)}
      .wxc-run-terminal{font-family:"Cascadia Code","SFMono-Regular",Consolas,monospace;font-size:11px;line-height:1.75;color:rgba(255,255,255,.62);white-space:pre-wrap}
      .wxc-run-terminal b{color:#9fdfff;letter-spacing:.06em}
      .wxc-run-terminal pre{white-space:pre-wrap;margin:8px 0 0;color:#ffaaa8}
      .wxc-run-line{font:11px/1.7 "Cascadia Code","SFMono-Regular",Consolas,monospace;white-space:pre-wrap;margin-top:8px;padding:8px 10px;border-left:2px solid rgba(159,223,255,.2);background:rgba(159,223,255,.025)}
      .wxc-run-stdout{color:rgba(255,255,255,.78)}
      .wxc-run-stderr{color:#ffaaa8;border-left-color:rgba(255,120,120,.35)}
      .wxc-run-ok{margin-top:10px;color:#9fdfff;font:10px/1.7 "Cascadia Code","SFMono-Regular",Consolas,monospace}
      .wxc-run-info{color:rgba(255,255,255,.55)}
      .wxc-run-error{border-color:rgba(255,120,120,.2);color:#ffaaa8}
    `;
    document.head.appendChild(style);
  }
}

window.addEventListener('hashchange', () => { stopWorker(); setTimeout(bind, 120); });
window.addEventListener('pageshow', () => setTimeout(bind, 120));
document.addEventListener('DOMContentLoaded', bind, { once: true });
setTimeout(bind, 250);
setInterval(() => { if (active()) bind(); }, 500);
