import './noir-professional-profile.css';
import { supabase } from './lib/supabase';

const ROUTE = '#/professional-profile';
const STORAGE_PREFIX = 'wolvex-professional-profile:';
let page = null;
let profileKey = STORAGE_PREFIX + 'guest';

const DEFAULT = {
  name: 'NOIR WOLVEX',
  handle: '@wolvex',
  headline: 'Creative Director • Designer • Developer',
  location: 'Bahrain',
  website: 'https://wolvex.vip',
  availability: 'AVAILABLE FOR COLLABORATION',
  about: 'Build a professional identity that feels like you — not a copy of a traditional CV.',
  skills: ['Branding', 'UI/UX', 'Web Development', 'Motion', 'Creative Direction'],
  experience: [],
  education: [],
  achievements: [],
  certificates: [],
  languages: ['Arabic', 'English'],
};

function active() { return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`); }
function esc(value = '') { return String(value).replace(/[&<>\"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '\"':'&quot;', "'":'&#39;' }[c])); }
function slug(value='') { return String(value).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''); }

async function getIdentityKey() {
  try {
    const { data } = await supabase.auth.getSession();
    const id = data?.session?.user?.id;
    if (id) {
      profileKey = STORAGE_PREFIX + id;
      return id;
    }
  } catch {}
  return null;
}

function loadProfile() {
  try {
    const raw = localStorage.getItem(profileKey);
    if (!raw) return structuredClone(DEFAULT);
    return { ...structuredClone(DEFAULT), ...JSON.parse(raw) };
  } catch {
    return structuredClone(DEFAULT);
  }
}

function saveProfile(profile) {
  localStorage.setItem(profileKey, JSON.stringify(profile));
}

function chips(items, cls='') {
  return (items || []).map(item => `<span class="wxpp-chip ${cls}">${esc(item)}</span>`).join('');
}

function section(title, kicker, body, action='') {
  return `<section class="wxpp-section"><div class="wxpp-section-head"><div><span class="wxpp-kicker">${esc(kicker)}</span><h2>${esc(title)}</h2></div>${action}</div>${body}</section>`;
}

function experienceCard(item) {
  return `<article class="wxpp-timeline-item"><div class="wxpp-dot"></div><div class="wxpp-card-content"><div class="wxpp-card-top"><div><strong>${esc(item.role)}</strong><span>${esc(item.company)}</span></div><time>${esc(item.period)}</time></div>${item.description ? `<p>${esc(item.description)}</p>` : ''}</div></article>`;
}

function educationCard(item) {
  return `<article class="wxpp-info-card"><div class="wxpp-icon">ED</div><div><strong>${esc(item.degree)}</strong><span>${esc(item.school)}</span><small>${esc(item.period)}</small></div></article>`;
}

function achievementCard(item, index) {
  return `<article class="wxpp-achievement"><span class="wxpp-achievement-no">${String(index + 1).padStart(2,'0')}</span><div><strong>${esc(item.title)}</strong><span>${esc(item.detail)}</span></div></article>`;
}

function certificateCard(item) {
  return `<article class="wxpp-certificate"><div class="wxpp-cert-mark">CERT</div><div><strong>${esc(item.name)}</strong><span>${esc(item.issuer)}</span><small>${esc(item.year)}</small></div></article>`;
}

function renderEditor(profile) {
  const backdrop = document.createElement('div');
  backdrop.className = 'wxpp-editor-backdrop';
  backdrop.innerHTML = `
    <section class="wxpp-editor" role="dialog" aria-modal="true">
      <button class="wxpp-editor-close" data-close>×</button>
      <div class="wxpp-kicker">WOLVEX / IDENTITY BUILDER</div>
      <h2>Shape your professional presence.</h2>
      <p class="wxpp-editor-intro">Fill the parts that define your work, credibility and direction. You control what appears on your public professional identity.</p>
      <form class="wxpp-form">
        <div class="wxpp-form-grid two">
          <label>FULL NAME<input name="name" value="${esc(profile.name)}" required></label>
          <label>HANDLE<input name="handle" value="${esc(profile.handle)}" placeholder="@yourname"></label>
        </div>
        <label>PROFESSIONAL HEADLINE<input name="headline" value="${esc(profile.headline)}" placeholder="e.g. Product Designer • Founder"></label>
        <div class="wxpp-form-grid two">
          <label>LOCATION<input name="location" value="${esc(profile.location)}" placeholder="City, Country"></label>
          <label>WEBSITE<input name="website" value="${esc(profile.website)}" placeholder="https://..."></label>
        </div>
        <div class="wxpp-form-grid two">
          <label>STATUS<input name="availability" value="${esc(profile.availability)}"></label>
          <label>SKILLS<input name="skills" value="${esc((profile.skills||[]).join(', '))}" placeholder="Design, Code, Strategy"></label>
        </div>
        <label>ABOUT<textarea name="about" rows="5" maxlength="900">${esc(profile.about)}</textarea></label>
        <div class="wxpp-form-section-title">EXPERIENCE</div>
        <div class="wxpp-repeat-list" data-list="experience">${(profile.experience||[]).map((x,i)=>`<div class="wxpp-repeat-row" data-row="experience"><input data-field="role" placeholder="Role" value="${esc(x.role)}"><input data-field="company" placeholder="Company" value="${esc(x.company)}"><input data-field="period" placeholder="2024 — Present" value="${esc(x.period)}"><input data-field="description" placeholder="What did you build or lead?" value="${esc(x.description)}"><button type="button" data-remove-row>×</button></div>`).join('')}</div>
        <button type="button" class="wxpp-add-row" data-add="experience">+ ADD EXPERIENCE</button>
        <div class="wxpp-form-section-title">EDUCATION</div>
        <div class="wxpp-repeat-list" data-list="education">${(profile.education||[]).map((x)=>`<div class="wxpp-repeat-row three" data-row="education"><input data-field="degree" placeholder="Degree" value="${esc(x.degree)}"><input data-field="school" placeholder="School / Institution" value="${esc(x.school)}"><input data-field="period" placeholder="2020 — 2024" value="${esc(x.period)}"><button type="button" data-remove-row>×</button></div>`).join('')}</div>
        <button type="button" class="wxpp-add-row" data-add="education">+ ADD EDUCATION</button>
        <div class="wxpp-form-section-title">ACHIEVEMENTS</div>
        <div class="wxpp-repeat-list" data-list="achievements">${(profile.achievements||[]).map((x)=>`<div class="wxpp-repeat-row three" data-row="achievements"><input data-field="title" placeholder="Achievement" value="${esc(x.title)}"><input data-field="detail" placeholder="Impact / result" value="${esc(x.detail)}"><input data-field="year" placeholder="2026" value="${esc(x.year||'')}"><button type="button" data-remove-row>×</button></div>`).join('')}</div>
        <button type="button" class="wxpp-add-row" data-add="achievements">+ ADD ACHIEVEMENT</button>
        <div class="wxpp-form-section-title">CERTIFICATIONS</div>
        <div class="wxpp-repeat-list" data-list="certificates">${(profile.certificates||[]).map((x)=>`<div class="wxpp-repeat-row three" data-row="certificates"><input data-field="name" placeholder="Certification" value="${esc(x.name)}"><input data-field="issuer" placeholder="Issuer" value="${esc(x.issuer)}"><input data-field="year" placeholder="2026" value="${esc(x.year)}"><button type="button" data-remove-row>×</button></div>`).join('')}</div>
        <button type="button" class="wxpp-add-row" data-add="certificates">+ ADD CERTIFICATE</button>
        <div class="wxpp-editor-actions"><button type="button" data-close class="wxpp-ghost">CANCEL</button><button type="submit" class="wxpp-save">SAVE IDENTITY <span>↗</span></button></div>
      </form>
    </section>`;
  document.body.appendChild(backdrop);

  const close = () => backdrop.remove();
  backdrop.querySelectorAll('[data-close]').forEach(btn => btn.onclick = close);
  backdrop.addEventListener('click', e => { if (e.target === backdrop) close(); });
  backdrop.querySelectorAll('[data-remove-row]').forEach(btn => btn.onclick = () => btn.closest('.wxpp-repeat-row')?.remove());
  backdrop.querySelectorAll('[data-add]').forEach(btn => btn.onclick = () => addRow(backdrop, btn.dataset.add));

  backdrop.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const next = {
      ...profile,
      name: String(form.get('name') || '').trim(),
      handle: String(form.get('handle') || '').trim() || '@wolvex',
      headline: String(form.get('headline') || '').trim(),
      location: String(form.get('location') || '').trim(),
      website: String(form.get('website') || '').trim(),
      availability: String(form.get('availability') || '').trim(),
      about: String(form.get('about') || '').trim(),
      skills: String(form.get('skills') || '').split(',').map(s => s.trim()).filter(Boolean),
      experience: collectRows(backdrop, 'experience'),
      education: collectRows(backdrop, 'education'),
      achievements: collectRows(backdrop, 'achievements'),
      certificates: collectRows(backdrop, 'certificates'),
    };
    if (!next.name) return;
    saveProfile(next);
    close();
    render();
  });
}

function addRow(root, type) {
  const list = root.querySelector(`[data-list="${type}"]`);
  if (!list) return;
  const map = {
    experience: `<div class="wxpp-repeat-row" data-row="experience"><input data-field="role" placeholder="Role"><input data-field="company" placeholder="Company"><input data-field="period" placeholder="2024 — Present"><input data-field="description" placeholder="What did you build or lead?"><button type="button" data-remove-row>×</button></div>`,
    education: `<div class="wxpp-repeat-row three" data-row="education"><input data-field="degree" placeholder="Degree"><input data-field="school" placeholder="School / Institution"><input data-field="period" placeholder="2020 — 2024"><button type="button" data-remove-row>×</button></div>`,
    achievements: `<div class="wxpp-repeat-row three" data-row="achievements"><input data-field="title" placeholder="Achievement"><input data-field="detail" placeholder="Impact / result"><input data-field="year" placeholder="2026"><button type="button" data-remove-row>×</button></div>`,
    certificates: `<div class="wxpp-repeat-row three" data-row="certificates"><input data-field="name" placeholder="Certification"><input data-field="issuer" placeholder="Issuer"><input data-field="year" placeholder="2026"><button type="button" data-remove-row>×</button></div>`,
  };
  list.insertAdjacentHTML('beforeend', map[type]);
  list.lastElementChild.querySelector('[data-remove-row]').onclick = () => list.lastElementChild.remove();
}

function collectRows(root, type) {
  return [...root.querySelectorAll(`[data-row="${type}"]`)].map(row => {
    const out = {};
    row.querySelectorAll('[data-field]').forEach(field => out[field.dataset.field] = field.value.trim());
    return out;
  }).filter(row => Object.values(row).some(Boolean));
}

function render() {
  if (!active()) { page?.remove(); page = null; return; }
  const profile = loadProfile();
  page?.remove();
  page = document.createElement('main');
  page.id = 'wolvex-professional-profile';
  page.innerHTML = `
    <div class="wxpp-bg"><span class="wxpp-orb gold"></span><span class="wxpp-orb blue"></span><span class="wxpp-line l1"></span><span class="wxpp-line l2"></span></div>
    <div class="wxpp-shell">
      <header class="wxpp-topbar"><div><span class="wxpp-kicker">WOLVEX / PROFESSIONAL IDENTITY</span><h1>YOUR <em>PROFESSIONAL</em> SIGNAL.</h1><p>Not a résumé. Not a social profile. Your WOLVEX identity — built for credibility, work and opportunities.</p></div><div class="wxpp-top-actions"><button class="wxpp-home" data-home>← HOME</button><button class="wxpp-edit-top" data-edit>EDIT IDENTITY</button></div></header>
      <section class="wxpp-hero-card">
        <div class="wxpp-hero-glow"></div><div class="wxpp-hero-grid"></div>
        <div class="wxpp-profile-badge"><span class="wxpp-badge-ring"></span><span>${esc((profile.name||'W').slice(0,1).toUpperCase())}</span></div>
        <div class="wxpp-identity-main"><span class="wxpp-mini-label">WOLVEX / MEMBER</span><h2>${esc(profile.name)}</h2><h3>${esc(profile.headline)}</h3><div class="wxpp-meta"><span>⌖ ${esc(profile.location || 'LOCATION NOT SET')}</span><span>◉ ${esc(profile.availability || 'OPEN TO OPPORTUNITIES')}</span>${profile.website ? `<a href="${esc(profile.website)}" target="_blank" rel="noreferrer">↗ WEBSITE</a>` : ''}</div></div>
        <div class="wxpp-signal"><span class="wxpp-signal-dot"></span><strong>PRO SIGNAL</strong><small>IDENTITY ACTIVE</small></div>
      </section>
      ${section('About', '01 / OVERVIEW', `<div class="wxpp-about">${esc(profile.about || 'Add your professional story from Edit Identity.')}</div><div class="wxpp-chip-row">${chips(profile.skills)}</div>`, '')}
      ${section('Experience', '02 / CAREER', profile.experience?.length ? `<div class="wxpp-timeline">${profile.experience.map(experienceCard).join('')}</div>` : `<div class="wxpp-empty-block">No experience added yet. Use <strong>EDIT IDENTITY</strong> to build your career timeline.</div>`)}
      <div class="wxpp-two-col">${section('Education', '03 / LEARNING', profile.education?.length ? `<div class="wxpp-stack">${profile.education.map(educationCard).join('')}</div>` : `<div class="wxpp-empty-block">Add degrees, institutions or training.</div>`)}${section('Achievements', '04 / IMPACT', profile.achievements?.length ? `<div class="wxpp-stack">${profile.achievements.map(achievementCard).join('')}</div>` : `<div class="wxpp-empty-block">Add wins, launches, milestones or measurable impact.</div>`)}</div>
      ${section('Credentials', '05 / PROOF', profile.certificates?.length ? `<div class="wxpp-certificate-grid">${profile.certificates.map(certificateCard).join('')}</div>` : `<div class="wxpp-empty-block">Add certifications, awards or professional credentials.</div>`)}
      ${section('Languages', '06 / GLOBAL', `<div class="wxpp-chip-row">${chips(profile.languages)}</div>`)}
      <footer class="wxpp-footer"><span>WOLVEX.VIP / PROFESSIONAL IDENTITY</span><span>BUILT FOR PEOPLE WHO BUILD.</span></footer>
    </div>`;
  document.body.appendChild(page);
  page.querySelector('[data-home]').onclick = () => { location.hash = '#/'; };
  page.querySelector('[data-edit]').onclick = () => renderEditor(profile);
}

window.addEventListener('hashchange', render);
window.addEventListener('pageshow', render);
document.addEventListener('DOMContentLoaded', () => { getIdentityKey().finally(render); }, { once: true });
getIdentityKey().finally(render);
