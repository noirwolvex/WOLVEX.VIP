import './noir-professional-profile-fallback.css';

const ROUTE = '#/professional-profile';
const KEY = 'wolvex-professional-identity-v2';
let mounted = null;

const DEFAULT = {
  name: 'NOIR WOLVEX',
  handle: '@wolvex',
  headline: 'Creative Director • Designer • Developer',
  location: 'Bahrain',
  website: 'https://wolvex.vip',
  availability: 'AVAILABLE FOR COLLABORATION',
  industry: 'Creative Technology',
  pronouns: '',
  years: '05+',
  projects: '40+',
  about: 'Build a professional identity that feels like you — not a copy of a traditional CV.',
  skills: ['Branding', 'UI/UX', 'Web Development', 'Motion', 'Creative Direction'],
  services: ['Brand Strategy', 'Web Experiences', 'Visual Systems', 'Creative Development'],
  languages: ['Arabic', 'English'],
  interests: ['Design', 'Technology', 'Motion', 'Innovation'],
  social: { linkedin: '', github: '', instagram: '', x: '' },
  experience: [],
  education: [],
  achievements: [],
  certificates: [],
  projectsList: []
};

const active = () => location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
const esc = (v = '') => String(v ?? '').replace(/[&<>\"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '\"':'&quot;', "'":'&#39;' }[c]));
const clone = v => JSON.parse(JSON.stringify(v));

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    return {
      ...clone(DEFAULT),
      ...raw,
      social: { ...clone(DEFAULT.social), ...(raw.social || {}) },
      skills: Array.isArray(raw.skills) ? raw.skills : clone(DEFAULT.skills),
      services: Array.isArray(raw.services) ? raw.services : clone(DEFAULT.services),
      languages: Array.isArray(raw.languages) ? raw.languages : clone(DEFAULT.languages),
      interests: Array.isArray(raw.interests) ? raw.interests : clone(DEFAULT.interests),
      experience: Array.isArray(raw.experience) ? raw.experience : [],
      education: Array.isArray(raw.education) ? raw.education : [],
      achievements: Array.isArray(raw.achievements) ? raw.achievements : [],
      certificates: Array.isArray(raw.certificates) ? raw.certificates : [],
      projectsList: Array.isArray(raw.projectsList) ? raw.projectsList : []
    };
  } catch {
    return clone(DEFAULT);
  }
}

function save(data) { localStorage.setItem(KEY, JSON.stringify(data)); }
function chips(items, cls='') { return (items || []).map(x => `<span class="wpf2-chip ${cls}">${esc(x)}</span>`).join(''); }
function score(data) {
  const checks = [data.name, data.handle, data.headline, data.location, data.about, data.website, data.skills.length, data.experience.length, data.education.length, data.achievements.length, data.certificates.length, data.projectsList.length];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}
function row(type, value = {}) {
  const maps = {
    experience: [['role','ROLE'],['company','COMPANY'],['period','2024 — PRESENT'],['description','WHAT DID YOU BUILD OR LEAD?']],
    education: [['degree','DEGREE'],['school','INSTITUTION'],['period','2020 — 2024']],
    achievements: [['title','ACHIEVEMENT'],['detail','IMPACT / RESULT'],['year','2026']],
    certificates: [['name','CERTIFICATION'],['issuer','ISSUER'],['year','2026']],
    projectsList: [['title','PROJECT'],['role','YOUR ROLE'],['url','LINK']]
  };
  return `<div class="wpf2-row ${type !== 'experience' ? 'compact' : ''}" data-row="${type}">${maps[type].map(([k,p]) => `<input data-field="${k}" placeholder="${p}" value="${esc(value[k] || '')}">`).join('')}<button type="button" class="wpf2-remove" data-remove>×</button></div>`;
}
function collect(root, type) {
  return [...root.querySelectorAll(`[data-row="${type}"]`)].map(r => {
    const out = {};
    r.querySelectorAll('[data-field]').forEach(input => { out[input.dataset.field] = input.value.trim(); });
    return out;
  }).filter(x => Object.values(x).some(Boolean));
}

function openEditor(data) {
  const modal = document.createElement('div');
  modal.className = 'wpf2-modal';
  modal.innerHTML = `
    <section class="wpf2-editor">
      <div class="wpf2-editor-head"><div><span class="wpf2-kicker">WOLVEX / IDENTITY BUILDER</span><h2>Design your professional signal.</h2><p>Everything here becomes part of the identity people see when they discover your work.</p></div><button type="button" class="wpf2-close" data-close>×</button></div>
      <form class="wpf2-form">
        <div class="wpf2-form-title">CORE IDENTITY</div>
        <div class="wpf2-form-grid two"><label>FULL NAME<input name="name" value="${esc(data.name)}"></label><label>HANDLE<input name="handle" value="${esc(data.handle)}"></label></div>
        <label>PROFESSIONAL HEADLINE<input name="headline" value="${esc(data.headline)}"></label>
        <div class="wpf2-form-grid three"><label>LOCATION<input name="location" value="${esc(data.location)}"></label><label>INDUSTRY<input name="industry" value="${esc(data.industry)}"></label><label>PRONOUNS<input name="pronouns" value="${esc(data.pronouns)}"></label></div>
        <div class="wpf2-form-grid three"><label>WEBSITE<input name="website" value="${esc(data.website)}"></label><label>YEARS EXPERIENCE<input name="years" value="${esc(data.years)}"></label><label>PROJECTS COMPLETED<input name="projects" value="${esc(data.projects)}"></label></div>
        <label>AVAILABILITY / STATUS<input name="availability" value="${esc(data.availability)}"></label>
        <label>ABOUT<textarea name="about" rows="5">${esc(data.about)}</textarea></label>
        <div class="wpf2-form-grid two"><label>SKILLS<input name="skills" value="${esc(data.skills.join(', '))}" placeholder="Design, Code, Strategy"></label><label>SERVICES<input name="services" value="${esc(data.services.join(', '))}" placeholder="Consulting, Design, Development"></label></div>
        <div class="wpf2-form-grid two"><label>LANGUAGES<input name="languages" value="${esc(data.languages.join(', '))}" placeholder="Arabic, English"></label><label>INTERESTS<input name="interests" value="${esc(data.interests.join(', '))}" placeholder="Design, AI, Film"></label></div>
        <div class="wpf2-form-title">SOCIAL PRESENCE</div>
        <div class="wpf2-form-grid four"><label>LINKEDIN<input name="linkedin" value="${esc(data.social.linkedin)}"></label><label>GITHUB<input name="github" value="${esc(data.social.github)}"></label><label>INSTAGRAM<input name="instagram" value="${esc(data.social.instagram)}"></label><label>X / TWITTER<input name="x" value="${esc(data.social.x)}"></label></div>
        ${['experience','education','achievements','certificates','projectsList'].map(type => `<div class="wpf2-form-title">${type === 'projectsList' ? 'FEATURED PROJECTS' : type.toUpperCase()}</div><div class="wpf2-rows" data-list="${type}">${data[type].map(x => row(type,x)).join('')}</div><button type="button" class="wpf2-add" data-add="${type}">+ ADD ${type === 'projectsList' ? 'PROJECT' : type.slice(0,-1).toUpperCase()}</button>`).join('')}
        <div class="wpf2-editor-actions"><button type="button" class="wpf2-cancel" data-close>CANCEL</button><button type="submit" class="wpf2-save">SAVE IDENTITY <span>↗</span></button></div>
      </form>
    </section>`;
  document.body.appendChild(modal);
  const close = () => modal.remove();
  modal.querySelectorAll('[data-close]').forEach(b => b.onclick = close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });
  modal.querySelectorAll('[data-remove]').forEach(b => b.onclick = () => b.closest('[data-row]')?.remove());
  modal.querySelectorAll('[data-add]').forEach(b => b.onclick = () => {
    const list = modal.querySelector(`[data-list="${b.dataset.add}"]`);
    list.insertAdjacentHTML('beforeend', row(b.dataset.add));
    list.lastElementChild.querySelector('[data-remove]').onclick = e => e.currentTarget.closest('[data-row]')?.remove();
  });
  modal.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const next = {
      ...data,
      name: String(f.get('name') || '').trim() || DEFAULT.name,
      handle: String(f.get('handle') || '').trim(),
      headline: String(f.get('headline') || '').trim(),
      location: String(f.get('location') || '').trim(),
      industry: String(f.get('industry') || '').trim(),
      pronouns: String(f.get('pronouns') || '').trim(),
      website: String(f.get('website') || '').trim(),
      years: String(f.get('years') || '').trim(),
      projects: String(f.get('projects') || '').trim(),
      availability: String(f.get('availability') || '').trim(),
      about: String(f.get('about') || '').trim(),
      skills: String(f.get('skills') || '').split(',').map(x=>x.trim()).filter(Boolean),
      services: String(f.get('services') || '').split(',').map(x=>x.trim()).filter(Boolean),
      languages: String(f.get('languages') || '').split(',').map(x=>x.trim()).filter(Boolean),
      interests: String(f.get('interests') || '').split(',').map(x=>x.trim()).filter(Boolean),
      social: { linkedin:String(f.get('linkedin')||'').trim(), github:String(f.get('github')||'').trim(), instagram:String(f.get('instagram')||'').trim(), x:String(f.get('x')||'').trim() },
      experience: collect(modal,'experience'), education: collect(modal,'education'), achievements: collect(modal,'achievements'), certificates: collect(modal,'certificates'), projectsList: collect(modal,'projectsList')
    };
    save(next); close(); render();
  };
}

function cardLink(label, url, key) { return url ? `<a class="wpf2-social" href="${esc(url)}" target="_blank" rel="noreferrer"><span>${key}</span>${esc(label)} ↗</a>` : ''; }
function sectionHead(num, kicker, title, hint='') { return `<div class="wpf2-section-head"><div><span class="wpf2-kicker">${num} / ${esc(kicker)}</span><h2>${esc(title)}</h2></div>${hint ? `<span class="wpf2-section-hint">${esc(hint)}</span>` : ''}</div>`; }

function render() {
  if (!active()) { mounted?.remove(); mounted = null; return; }
  const d = load();
  const strength = score(d);
  mounted?.remove();
  mounted = document.createElement('main');
  mounted.id = 'wolvex-professional-profile-fallback';
  const projects = d.projectsList || [];
  const socials = Object.entries(d.social || {}).filter(([,v])=>v);
  mounted.innerHTML = `
    <div class="wpf2-bg"><span class="wpf2-orb gold"></span><span class="wpf2-orb blue"></span><span class="wpf2-orb cyan"></span><span class="wpf2-beam one"></span><span class="wpf2-beam two"></span></div>
    <div class="wpf2-shell">
      <header class="wpf2-top">
        <div><span class="wpf2-kicker">WOLVEX / PROFESSIONAL IDENTITY</span><h1>BUILD YOUR <em>SIGNAL.</em></h1><p>A living professional identity designed for people who create, lead, build and move ideas forward.</p></div>
        <div class="wpf2-actions"><button class="wpf2-btn" data-home>← HOME</button><button class="wpf2-btn primary" data-edit>EDIT IDENTITY</button></div>
      </header>

      <section class="wpf2-hero">
        <div class="wpf2-hero-grid"></div><div class="wpf2-hero-glow"></div>
        <div class="wpf2-avatar-wrap"><span class="wpf2-avatar-ring"></span><div class="wpf2-avatar">${esc((d.name||'W').slice(0,1).toUpperCase())}</div><span class="wpf2-live-ring"></span></div>
        <div class="wpf2-hero-main"><span class="wpf2-mini">WOLVEX / MEMBER IDENTITY</span><h2>${esc(d.name)}</h2><div class="wpf2-handle">${esc(d.handle || '@wolvex')}</div><h3>${esc(d.headline)}</h3><div class="wpf2-meta"><span>⌖ ${esc(d.location || 'LOCATION NOT SET')}</span><span>◈ ${esc(d.industry || 'CREATIVE TECHNOLOGY')}</span><span>◉ ${esc(d.availability || 'OPEN TO OPPORTUNITIES')}</span>${d.pronouns ? `<span>${esc(d.pronouns)}</span>` : ''}</div></div>
        <div class="wpf2-signal-card"><div class="wpf2-signal-top"><span class="wpf2-signal-dot"></span><b>PRO SIGNAL</b></div><strong>${strength}%</strong><span>IDENTITY STRENGTH</span><div class="wpf2-progress"><i style="width:${strength}%"></i></div><small>Complete your signal to stand out.</small></div>
      </section>

      <section class="wpf2-stat-strip"><div><strong>${esc(d.years || '05+')}</strong><span>YEARS EXPERIENCE</span></div><div><strong>${esc(d.projects || '40+')}</strong><span>PROJECTS</span></div><div><strong>${d.skills.length || 0}</strong><span>CORE SKILLS</span></div><div><strong>${d.certificates.length || 0}</strong><span>CREDENTIALS</span></div></section>

      <section class="wpf2-feature"><div class="wpf2-feature-glow"></div><div><span class="wpf2-kicker">FEATURED / PROFESSIONAL STORY</span><h2>${esc(d.about || 'Your professional story starts here.')}</h2></div><div class="wpf2-feature-side">${d.website ? `<a href="${esc(d.website)}" target="_blank" rel="noreferrer">VISIT WEBSITE ↗</a>` : '<span>WEBSITE NOT SET</span>'}</div></section>

      <section class="wpf2-section">${sectionHead('01','EXPERTISE','What I bring','CORE CAPABILITIES')}<div class="wpf2-skill-grid">${d.skills.map((s,i)=>`<article class="wpf2-skill-card"><span class="wpf2-skill-no">0${(i+1)}</span><div><strong>${esc(s)}</strong><span class="wpf2-skill-line"><i style="width:${Math.max(54,82-(i*6))}%"></i></span></div><em>${i<2?'CORE':i<4?'ADVANCED':'SPECIALIZED'}</em></article>`).join('')}</div></section>

      <div class="wpf2-columns">
        <section class="wpf2-section">${sectionHead('02','SERVICES','What I offer','WORK WITH ME')}<div class="wpf2-service-grid">${d.services.map((s,i)=>`<article class="wpf2-service"><span>0${i+1}</span><strong>${esc(s)}</strong><small>WOLVEX / PROFESSIONAL SERVICE</small><b>↗</b></article>`).join('')}</div></section>
        <section class="wpf2-section">${sectionHead('03','GLOBAL','Languages & interests','SIGNAL')}<div class="wpf2-mini-block"><span>LANGUAGES</span><div>${chips(d.languages)}</div></div><div class="wpf2-mini-block"><span>INTERESTS</span><div>${chips(d.interests,'gold')}</div></div>${socials.length?`<div class="wpf2-socials">${cardLink('LinkedIn',d.social.linkedin,'in')}${cardLink('GitHub',d.social.github,'gh')}${cardLink('Instagram',d.social.instagram,'ig')}${cardLink('X',d.social.x,'x')}</div>`:''}</section>
      </div>

      <section class="wpf2-section">${sectionHead('04','CAREER','Experience','TIMELINE')}${d.experience.length?`<div class="wpf2-timeline">${d.experience.map((x,i)=>`<article class="wpf2-time"><span class="wpf2-time-dot"></span><div class="wpf2-time-card"><div><span class="wpf2-time-no">0${i+1}</span><strong>${esc(x.role)}</strong><small>${esc(x.company)} • ${esc(x.period)}</small></div><p>${esc(x.description||'')}</p></div></article>`).join('')}</div>`:'<div class="wpf2-empty">YOUR CAREER TIMELINE IS WAITING. Add your experience through EDIT IDENTITY.</div>'}</section>

      <div class="wpf2-columns">
        <section class="wpf2-section">${sectionHead('05','LEARNING','Education','KNOWLEDGE')}${d.education.length?`<div class="wpf2-stack">${d.education.map(x=>`<article class="wpf2-credential"><span class="wpf2-credential-icon">ED</span><div><strong>${esc(x.degree)}</strong><small>${esc(x.school)}</small><em>${esc(x.period)}</em></div></article>`).join('')}</div>`:'<div class="wpf2-empty">Add degrees, institutions or specialist training.</div>'}</section>
        <section class="wpf2-section">${sectionHead('06','PROOF','Credentials','TRUST')}${d.certificates.length?`<div class="wpf2-cert-grid">${d.certificates.map(x=>`<article class="wpf2-cert"><span>CERTIFIED</span><strong>${esc(x.name)}</strong><small>${esc(x.issuer)} • ${esc(x.year)}</small><i>✦</i></article>`).join('')}</div>`:'<div class="wpf2-empty">Add certifications, awards or professional credentials.</div>'}</section>
      </div>

      <section class="wpf2-section">${sectionHead('07','IMPACT','Achievements','MILESTONES')}${d.achievements.length?`<div class="wpf2-achievement-grid">${d.achievements.map((x,i)=>`<article class="wpf2-achievement"><span class="wpf2-ach-no">${String(i+1).padStart(2,'0')}</span><div><strong>${esc(x.title)}</strong><p>${esc(x.detail)}</p></div><time>${esc(x.year)}</time></article>`).join('')}</div>`:'<div class="wpf2-empty">Add launches, awards, milestones or measurable outcomes.</div>'}</section>

      <section class="wpf2-section">${sectionHead('08','WORK','Featured Projects','SELECTED WORK')}${projects.length?`<div class="wpf2-project-grid">${projects.map((x,i)=>`<article class="wpf2-project"><div class="wpf2-project-top"><span>PROJECT / 0${i+1}</span><b>↗</b></div><h3>${esc(x.title)}</h3><p>${esc(x.role)}</p>${x.url?`<a href="${esc(x.url)}" target="_blank" rel="noreferrer">OPEN PROJECT ↗</a>`:''}</article>`).join('')}</div>`:'<div class="wpf2-empty">Show the work you want people to remember you for.</div>'}</section>

      <footer class="wpf2-footer"><div><span>WOLVEX.VIP / PROFESSIONAL IDENTITY</span><strong>BUILT FOR PEOPLE WHO BUILD.</strong></div><button data-home>RETURN HOME ↗</button></footer>
    </div>`;

  document.body.appendChild(mounted);
  mounted.querySelectorAll('[data-home]').forEach(b => b.onclick = () => { location.hash = '#/'; });
  mounted.querySelector('[data-edit]').onclick = () => openEditor(d);
}

window.addEventListener('hashchange', render);
window.addEventListener('pageshow', render);
document.addEventListener('DOMContentLoaded', render, { once: true });
render();
