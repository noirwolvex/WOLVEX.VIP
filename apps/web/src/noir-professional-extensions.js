import './noir-professional-extensions.css';

const ROUTE = '#/professional-profile';
const EXT = 'wolvex-professional-identity-extensions';
let observer = null;
let mountedFor = null;
let mountTimer = null;

const DEFAULT = {
  personality: '',
  strengths: ['Creative thinking', 'Problem solving', 'Attention to detail'],
  softSkills: ['Communication', 'Leadership', 'Collaboration'],
  hobbies: [],
  interests: ['Design', 'Technology', 'Innovation'],
  values: ['Quality', 'Originality', 'Growth'],
  workStyle: 'Deep work + collaborative sprints',
  environment: 'Creative, focused and ambitious',
  goals: '',
  favoriteColor: '',
  favoriteGenre: '',
  favoriteTool: '',
  favoritePlatform: '',
  preferredRoles: ['Creative Direction', 'Design', 'Development'],
  availabilityNote: '',
  communicationStyle: 'Direct, thoughtful and constructive'
};

const active = () => location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
const esc = (v = '') => String(v ?? '').replace(/[&<>\"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '\"':'&quot;', "'":'&#39;' }[c]));
const clone = v => JSON.parse(JSON.stringify(v));
const chips = a => (Array.isArray(a) ? a : []).filter(Boolean).map(v => `<span class="wpe-chip">${esc(v)}</span>`).join('');

function loadExt() {
  try {
    const raw = JSON.parse(localStorage.getItem(EXT) || '{}');
    return {
      ...clone(DEFAULT),
      ...raw,
      strengths: Array.isArray(raw.strengths) ? raw.strengths : clone(DEFAULT.strengths),
      softSkills: Array.isArray(raw.softSkills) ? raw.softSkills : clone(DEFAULT.softSkills),
      hobbies: Array.isArray(raw.hobbies) ? raw.hobbies : [],
      interests: Array.isArray(raw.interests) ? raw.interests : clone(DEFAULT.interests),
      values: Array.isArray(raw.values) ? raw.values : clone(DEFAULT.values),
      preferredRoles: Array.isArray(raw.preferredRoles) ? raw.preferredRoles : clone(DEFAULT.preferredRoles),
    };
  } catch {
    return clone(DEFAULT);
  }
}

function saveExt(v) {
  localStorage.setItem(EXT, JSON.stringify(v));
}

function words(value) {
  return String(value || '').split(',').map(x => x.trim()).filter(Boolean);
}

function renderPanel(data) {
  const host = document.createElement('section');
  host.id = 'wolvex-professional-extensions';
  host.className = 'wpe-panel';
  host.innerHTML = `
    <div class="wpe-head"><div><span class="wpe-kicker">07 / PERSONAL SIGNAL</span><h2>Beyond the <em>résumé.</em></h2><p>Your professional identity also shows how you think, work, recharge and what you value.</p></div><button type="button" class="wpe-edit" data-edit-personal>EDIT PERSONAL SIGNAL ↗</button></div>
    <div class="wpe-grid">
      <article class="wpe-card wpe-personality"><div class="wpe-card-top"><span>PERSONALITY</span><i>✦</i></div><strong>${esc(data.personality || 'Tell people what it feels like to work with you.')}</strong><small>HOW I SHOW UP</small></article>
      <article class="wpe-card"><div class="wpe-card-top"><span>WORK STYLE</span><i>◌</i></div><strong>${esc(data.workStyle)}</strong><small>${esc(data.communicationStyle)}</small></article>
      <article class="wpe-card"><div class="wpe-card-top"><span>ENVIRONMENT</span><i>⌂</i></div><strong>${esc(data.environment)}</strong><small>PREFERRED WORK ENVIRONMENT</small></article>
      <article class="wpe-card"><div class="wpe-card-top"><span>VALUES</span><i>◇</i></div><div class="wpe-chips">${chips(data.values)}</div><small>WHAT GUIDES MY WORK</small></article>
    </div>
    <div class="wpe-columns">
      <article class="wpe-card wpe-wide"><div class="wpe-card-top"><span>STRENGTHS</span><i>✧</i></div><div class="wpe-chips">${chips(data.strengths)}</div><small>CORE PERSONAL STRENGTHS</small></article>
      <article class="wpe-card wpe-wide"><div class="wpe-card-top"><span>SOFT SKILLS</span><i>∞</i></div><div class="wpe-chips">${chips(data.softSkills)}</div><small>HOW I COLLABORATE</small></article>
      <article class="wpe-card wpe-wide"><div class="wpe-card-top"><span>HOBBIES & INTERESTS</span><i>◈</i></div><div class="wpe-chips">${chips([...data.hobbies, ...data.interests])}</div><small>OFF-DUTY CURIOSITY</small></article>
      <article class="wpe-card wpe-wide"><div class="wpe-card-top"><span>PREFERRED ROLES</span><i>↗</i></div><div class="wpe-chips">${chips(data.preferredRoles)}</div><small>ROLES I ENJOY</small></article>
    </div>
    <div class="wpe-favorites"><div class="wpe-fav-title"><span>08 / FAVORITES</span><strong>Small details. Strong signal.</strong></div><div class="wpe-fav-grid">
      <div><span>COLOR</span><strong>${esc(data.favoriteColor || '—')}</strong></div>
      <div><span>GENRE</span><strong>${esc(data.favoriteGenre || '—')}</strong></div>
      <div><span>TOOL</span><strong>${esc(data.favoriteTool || '—')}</strong></div>
      <div><span>PLATFORM</span><strong>${esc(data.favoritePlatform || '—')}</strong></div>
    </div></div>
    <div class="wpe-goals"><span>09 / DIRECTION</span><div><h3>${esc(data.goals || 'Set the professional direction you want to move toward.')}</h3><small>${esc(data.availabilityNote || 'Your next chapter starts with a clear signal.')}</small></div></div>
  `;
  host.querySelector('[data-edit-personal]').onclick = () => openEditor(loadExt());
  return host;
}

function openEditor(data) {
  const modal = document.createElement('div');
  modal.className = 'wpe-modal';
  modal.innerHTML = `
    <section class="wpe-editor"><header><div><span class="wpe-kicker">WOLVEX / PERSONAL SIGNAL</span><h2>Complete the human side of your identity.</h2></div><button type="button" class="wpe-close">×</button></header>
      <form>
        <div class="wpe-form-section"><span>PERSONALITY & WORK STYLE</span><label>PERSONALITY<textarea name="personality" rows="3" placeholder="Curious, calm, ambitious...">${esc(data.personality)}</textarea></label><div class="wpe-form-grid"><label>WORK STYLE<input name="workStyle" value="${esc(data.workStyle)}"></label><label>ENVIRONMENT<input name="environment" value="${esc(data.environment)}"></label><label>COMMUNICATION STYLE<input name="communicationStyle" value="${esc(data.communicationStyle)}"></label><label>AVAILABILITY NOTE<input name="availabilityNote" value="${esc(data.availabilityNote)}"></label></div></div>
        <div class="wpe-form-section"><span>PROFESSIONAL TRAITS</span><div class="wpe-form-grid"><label>STRENGTHS<input name="strengths" value="${esc(data.strengths.join(', '))}" placeholder="Creativity, Leadership, Focus"></label><label>SOFT SKILLS<input name="softSkills" value="${esc(data.softSkills.join(', '))}" placeholder="Communication, Teamwork"></label><label>VALUES<input name="values" value="${esc(data.values.join(', '))}" placeholder="Quality, Growth, Integrity"></label><label>PREFERRED ROLES<input name="preferredRoles" value="${esc(data.preferredRoles.join(', '))}" placeholder="Design, Founder, Developer"></label></div></div>
        <div class="wpe-form-section"><span>HOBBIES & INTERESTS</span><div class="wpe-form-grid"><label>HOBBIES<input name="hobbies" value="${esc(data.hobbies.join(', '))}" placeholder="Photography, Gaming, Travel"></label><label>INTERESTS<input name="interests" value="${esc(data.interests.join(', '))}" placeholder="AI, Architecture, Film"></label></div></div>
        <div class="wpe-form-section"><span>FAVORITE THINGS</span><div class="wpe-form-grid"><label>FAVORITE COLOR<input name="favoriteColor" value="${esc(data.favoriteColor)}"></label><label>FAVORITE GENRE<input name="favoriteGenre" value="${esc(data.favoriteGenre)}"></label><label>FAVORITE TOOL<input name="favoriteTool" value="${esc(data.favoriteTool)}"></label><label>FAVORITE PLATFORM<input name="favoritePlatform" value="${esc(data.favoritePlatform)}"></label></div></div>
        <div class="wpe-form-section"><span>FUTURE</span><label>GOALS / DIRECTION<textarea name="goals" rows="3" placeholder="What do you want to build next?">${esc(data.goals)}</textarea></label></div>
        <footer><button type="button" class="wpe-cancel">CANCEL</button><button type="submit" class="wpe-save">SAVE PERSONAL SIGNAL ↗</button></footer>
      </form>
    </section>`;
  document.body.appendChild(modal);
  const close = () => modal.remove();
  modal.querySelector('.wpe-close').onclick = close;
  modal.querySelector('.wpe-cancel').onclick = close;
  modal.onclick = e => { if (e.target === modal) close(); };
  modal.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const next = {
      personality: String(f.get('personality') || '').trim(),
      workStyle: String(f.get('workStyle') || '').trim(),
      environment: String(f.get('environment') || '').trim(),
      communicationStyle: String(f.get('communicationStyle') || '').trim(),
      availabilityNote: String(f.get('availabilityNote') || '').trim(),
      strengths: words(f.get('strengths')),
      softSkills: words(f.get('softSkills')),
      values: words(f.get('values')),
      preferredRoles: words(f.get('preferredRoles')),
      hobbies: words(f.get('hobbies')),
      interests: words(f.get('interests')),
      favoriteColor: String(f.get('favoriteColor') || '').trim(),
      favoriteGenre: String(f.get('favoriteGenre') || '').trim(),
      favoriteTool: String(f.get('favoriteTool') || '').trim(),
      favoritePlatform: String(f.get('favoritePlatform') || '').trim(),
      goals: String(f.get('goals') || '').trim()
    };
    saveExt(next);
    close();
    mount();
  };
}

function getHost() {
  // Use the full fallback renderer when it exists. Otherwise mount into the
  // emergency renderer that is currently responsible for the visible page.
  return document.querySelector('#wolvex-professional-profile-fallback')
    || document.querySelector('#wolvex-pro-emergency');
}

function mount() {
  if (!active()) return;
  const root = getHost();
  if (!root) {
    window.clearTimeout(mountTimer);
    mountTimer = window.setTimeout(mount, 160);
    return;
  }
  const current = root.querySelector('#wolvex-professional-extensions');
  if (current) {
    mountedFor = root;
    return;
  }
  root.appendChild(renderPanel(loadExt()));
  mountedFor = root;
}

function sync() {
  if (!active()) {
    document.getElementById('wolvex-professional-extensions')?.remove();
    mountedFor = null;
    return;
  }
  mount();
  if (!observer) {
    observer = new MutationObserver(() => {
      if (!active()) return;
      const root = getHost();
      if (root && !root.querySelector('#wolvex-professional-extensions')) requestAnimationFrame(mount);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
}

window.addEventListener('hashchange', sync);
window.addEventListener('pageshow', sync);
document.addEventListener('DOMContentLoaded', sync, { once: true });
sync();
