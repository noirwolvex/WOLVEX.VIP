import './noir-professional-profile.css';

const ROUTE = '#/professional-profile';
const KEY = 'wolvex-professional-identity-fallback';
const LEGACY_KEYS = ['wolvex-professional-identity-v2', 'wolvex-professional-profile:guest'];
let page = null;
let openModal = null;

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
  hobbies: ['Photography', 'Gaming'],
  interests: ['Design', 'Technology', 'Innovation'],
  personality: 'Curious, ambitious and detail-focused.',
  strengths: ['Creative thinking', 'Problem solving', 'Attention to detail'],
  softSkills: ['Communication', 'Leadership', 'Collaboration'],
  values: ['Quality', 'Originality', 'Growth'],
  workStyle: 'Deep work + collaborative sprints',
  environment: 'Creative, focused and ambitious',
  communicationStyle: 'Direct, thoughtful and constructive',
  goals: 'Build meaningful products, creative systems and ambitious digital experiences.',
  favoriteColor: '',
  favoriteGenre: '',
  favoriteTool: '',
  favoritePlatform: '',
  social: { linkedin: '', github: '', instagram: '', x: '' },
  experience: [],
  education: [],
  achievements: [],
  certificates: [],
  projectsList: []
};

const active = () => location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);
const clone = value => JSON.parse(JSON.stringify(value));
const esc = (value = '') => String(value ?? '').replace(/[&<>\"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '\"':'&quot;', "'":'&#39;' }[c]));
const words = value => String(value || '').split(',').map(v => v.trim()).filter(Boolean);
const list = (value, fallback=[]) => Array.isArray(value) ? value.filter(Boolean) : fallback;

function normalize(raw = {}) {
  return {
    ...clone(DEFAULT),
    ...raw,
    skills: list(raw.skills, DEFAULT.skills),
    services: list(raw.services, DEFAULT.services),
    languages: list(raw.languages, DEFAULT.languages),
    hobbies: list(raw.hobbies, DEFAULT.hobbies),
    interests: list(raw.interests, DEFAULT.interests),
    strengths: list(raw.strengths, DEFAULT.strengths),
    softSkills: list(raw.softSkills, DEFAULT.softSkills),
    values: list(raw.values, DEFAULT.values),
    experience: Array.isArray(raw.experience) ? raw.experience : [],
    education: Array.isArray(raw.education) ? raw.education : [],
    achievements: Array.isArray(raw.achievements) ? raw.achievements : [],
    certificates: Array.isArray(raw.certificates) ? raw.certificates : [],
    projectsList: Array.isArray(raw.projectsList) ? raw.projectsList : [],
    social: { ...DEFAULT.social, ...(raw.social || {}) }
  };
}

function load() {
  const candidates = [KEY, ...LEGACY_KEYS];
  for (const storageKey of candidates) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) return normalize(JSON.parse(raw));
    } catch {}
  }
  return clone(DEFAULT);
}

function save(profile) {
  localStorage.setItem(KEY, JSON.stringify(normalize(profile)));
}

function chips(items, gold=false) {
  return list(items).map(item => `<span class="wpv-chip${gold ? ' gold' : ''}">${esc(item)}</span>`).join('');
}

function score(profile) {
  const checks = [profile.name, profile.handle, profile.headline, profile.location, profile.about, profile.website, profile.skills.length, profile.experience.length, profile.education.length, profile.achievements.length, profile.certificates.length, profile.personality, profile.values.length, profile.goals];
  return Math.min(100, Math.max(1, Math.round((checks.filter(Boolean).length / checks.length) * 100)));
}

function sectionHead(number, label, title, hint='') {
  return `<div class="wpv-section-head"><div><span class="wpv-kicker">${number} / ${esc(label)}</span><h2>${esc(title)}</h2></div>${hint ? `<span class="wpv-hint">${esc(hint)}</span>` : ''}</div>`;
}

function row(type, item = {}) {
  const configs = {
    experience: [['role','ROLE'],['company','COMPANY'],['period','2024 — PRESENT'],['description','WHAT DID YOU BUILD OR LEAD?']],
    education: [['degree','DEGREE'],['school','INSTITUTION'],['period','2020 — 2024']],
    achievements: [['title','ACHIEVEMENT'],['detail','IMPACT / RESULT'],['year','2026']],
    certificates: [['name','CERTIFICATION'],['issuer','ISSUER'],['year','2026']],
    projectsList: [['title','PROJECT'],['role','YOUR ROLE'],['url','PROJECT LINK']]
  };
  const fields = configs[type];
  return `<div class="wpv-row${type === 'experience' ? '' : ' compact'}" data-row="${type}">${fields.map(([key, placeholder]) => `<input data-field="${key}" value="${esc(item[key] || '')}" placeholder="${placeholder}">`).join('')}<button type="button" class="wpv-remove" data-remove>×</button></div>`;
}

function collect(root, type) {
  return [...root.querySelectorAll(`[data-row="${type}"]`)].map(rowEl => {
    const out = {};
    rowEl.querySelectorAll('[data-field]').forEach(field => { out[field.dataset.field] = field.value.trim(); });
    return out;
  }).filter(item => Object.values(item).some(Boolean));
}

function editor(profile) {
  const modal = document.createElement('div');
  modal.className = 'wpv-modal';
  modal.innerHTML = `
    <section class="wpv-editor" role="dialog" aria-modal="true">
      <div class="wpv-editor-head"><div><span class="wpv-kicker">WOLVEX / IDENTITY BUILDER</span><h2>Build the complete version of you.</h2><p>Professional credibility, personal character, interests, preferences and direction — all in one identity.</p></div><button class="wpv-close" type="button" data-close>×</button></div>
      <form class="wpv-form">
        <div class="wpv-form-title">CORE IDENTITY</div>
        <div class="wpv-form-grid two"><label>FULL NAME<input name="name" value="${esc(profile.name)}"></label><label>HANDLE<input name="handle" value="${esc(profile.handle)}"></label></div>
        <label>PROFESSIONAL HEADLINE<input name="headline" value="${esc(profile.headline)}"></label>
        <div class="wpv-form-grid two"><label>LOCATION<input name="location" value="${esc(profile.location)}"></label><label>INDUSTRY<input name="industry" value="${esc(profile.industry)}"></label></div>
        <div class="wpv-form-grid two"><label>WEBSITE<input name="website" value="${esc(profile.website)}"></label><label>STATUS / AVAILABILITY<input name="availability" value="${esc(profile.availability)}"></label></div>
        <div class="wpv-form-grid two"><label>PRONOUNS / PREFERRED IDENTITY<input name="pronouns" value="${esc(profile.pronouns)}"></label><label>YEARS EXPERIENCE<input name="years" value="${esc(profile.years)}"></label></div>
        <div class="wpv-form-grid two"><label>PROJECTS COMPLETED<input name="projects" value="${esc(profile.projects)}"></label><label>SKILLS<input name="skills" value="${esc(profile.skills.join(', '))}"></label></div>
        <label>ABOUT / PROFESSIONAL STORY<textarea name="about" rows="5">${esc(profile.about)}</textarea></label>

        <div class="wpv-form-title">PERSONALITY & CHARACTER</div>
        <label>PERSONALITY<input name="personality" value="${esc(profile.personality)}" placeholder="Curious, calm, ambitious..."></label>
        <div class="wpv-form-grid two"><label>STRENGTHS<input name="strengths" value="${esc(profile.strengths.join(', '))}"></label><label>SOFT SKILLS<input name="softSkills" value="${esc(profile.softSkills.join(', '))}"></label></div>
        <div class="wpv-form-grid two"><label>VALUES<input name="values" value="${esc(profile.values.join(', '))}"></label><label>WORK STYLE<input name="workStyle" value="${esc(profile.workStyle)}"></label></div>
        <div class="wpv-form-grid two"><label>PREFERRED ENVIRONMENT<input name="environment" value="${esc(profile.environment)}"></label><label>COMMUNICATION STYLE<input name="communicationStyle" value="${esc(profile.communicationStyle)}"></label></div>
        <div class="wpv-form-grid two"><label>HOBBIES<input name="hobbies" value="${esc(profile.hobbies.join(', '))}" placeholder="Photography, Gaming, Travel"></label><label>INTERESTS<input name="interests" value="${esc(profile.interests.join(', '))}" placeholder="AI, Film, Architecture"></label></div>

        <div class="wpv-form-title">FAVORITES</div>
        <div class="wpv-form-grid two"><label>FAVORITE COLOR<input name="favoriteColor" value="${esc(profile.favoriteColor)}"></label><label>FAVORITE GENRE<input name="favoriteGenre" value="${esc(profile.favoriteGenre)}"></label><label>FAVORITE TOOL<input name="favoriteTool" value="${esc(profile.favoriteTool)}"></label><label>FAVORITE PLATFORM<input name="favoritePlatform" value="${esc(profile.favoritePlatform)}"></label></div>

        <div class="wpv-form-title">PROFESSIONAL DETAILS</div>
        <div class="wpv-form-grid two"><label>SERVICES<input name="services" value="${esc(profile.services.join(', '))}"></label><label>LANGUAGES<input name="languages" value="${esc(profile.languages.join(', '))}"></label></div>
        <label>GOALS / FUTURE DIRECTION<textarea name="goals" rows="4">${esc(profile.goals)}</textarea></label>

        <div class="wpv-form-title">SOCIAL PRESENCE</div>
        <div class="wpv-form-grid two"><label>LINKEDIN<input name="linkedin" value="${esc(profile.social.linkedin)}"></label><label>GITHUB<input name="github" value="${esc(profile.social.github)}"></label><label>INSTAGRAM<input name="instagram" value="${esc(profile.social.instagram)}"></label><label>X / TWITTER<input name="x" value="${esc(profile.social.x)}"></label></div>

        ${['experience','education','achievements','certificates','projectsList'].map(type => `<div class="wpv-form-title">${type === 'projectsList' ? 'FEATURED PROJECTS' : type.toUpperCase()}</div><div class="wpv-rows" data-list="${type}">${list(profile[type]).map(item => row(type,item)).join('')}</div><button type="button" class="wpv-add" data-add="${type}">+ ADD ${type === 'projectsList' ? 'PROJECT' : type.slice(0,-1).toUpperCase()}</button>`).join('')}
        <div class="wpv-editor-actions"><button class="wpv-cancel" type="button" data-close>CANCEL</button><button class="wpv-save" type="submit">SAVE IDENTITY ↗</button></div>
      </form>
    </section>`;

  document.body.appendChild(modal);
  openModal = modal;
  const close = () => { modal.remove(); openModal = null; };
  modal.querySelectorAll('[data-close]').forEach(button => button.onclick = close);
  modal.onclick = event => { if (event.target === modal) close(); };
  modal.querySelectorAll('[data-remove]').forEach(button => button.onclick = () => button.closest('[data-row]')?.remove());
  modal.querySelectorAll('[data-add]').forEach(button => button.onclick = () => {
    const type = button.dataset.add;
    const target = modal.querySelector(`[data-list="${type}"]`);
    target.insertAdjacentHTML('beforeend', row(type));
    target.lastElementChild.querySelector('[data-remove]').onclick = () => target.lastElementChild.remove();
  });

  modal.querySelector('form').onsubmit = event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = normalize({
      ...profile,
      name: String(form.get('name') || '').trim() || DEFAULT.name,
      handle: String(form.get('handle') || '').trim() || DEFAULT.handle,
      headline: String(form.get('headline') || '').trim(),
      location: String(form.get('location') || '').trim(),
      industry: String(form.get('industry') || '').trim(),
      website: String(form.get('website') || '').trim(),
      availability: String(form.get('availability') || '').trim(),
      pronouns: String(form.get('pronouns') || '').trim(),
      years: String(form.get('years') || '').trim(),
      projects: String(form.get('projects') || '').trim(),
      about: String(form.get('about') || '').trim(),
      skills: words(form.get('skills')),
      personality: String(form.get('personality') || '').trim(),
      strengths: words(form.get('strengths')),
      softSkills: words(form.get('softSkills')),
      values: words(form.get('values')),
      workStyle: String(form.get('workStyle') || '').trim(),
      environment: String(form.get('environment') || '').trim(),
      communicationStyle: String(form.get('communicationStyle') || '').trim(),
      hobbies: words(form.get('hobbies')),
      interests: words(form.get('interests')),
      favoriteColor: String(form.get('favoriteColor') || '').trim(),
      favoriteGenre: String(form.get('favoriteGenre') || '').trim(),
      favoriteTool: String(form.get('favoriteTool') || '').trim(),
      favoritePlatform: String(form.get('favoritePlatform') || '').trim(),
      services: words(form.get('services')),
      languages: words(form.get('languages')),
      goals: String(form.get('goals') || '').trim(),
      social: { linkedin:String(form.get('linkedin')||'').trim(), github:String(form.get('github')||'').trim(), instagram:String(form.get('instagram')||'').trim(), x:String(form.get('x')||'').trim() },
      experience: collect(modal,'experience'),
      education: collect(modal,'education'),
      achievements: collect(modal,'achievements'),
      certificates: collect(modal,'certificates'),
      projectsList: collect(modal,'projectsList')
    });
    save(next);
    close();
    render();
  };
}

function render() {
  if (!active()) {
    openModal?.remove();
    openModal = null;
    page?.remove();
    page = null;
    return;
  }
  const profile = load();
  const strength = score(profile);
  page?.remove();
  page = document.createElement('main');
  page.id = 'wolvex-professional-v2';
  page.innerHTML = `
    <div class="wpv-bg"><span class="wpv-orb blue"></span><span class="wpv-orb gold"></span><span class="wpv-orb cyan"></span></div>
    <div class="wpv-shell">
      <header class="wpv-top"><div><span class="wpv-kicker">WOLVEX / PROFESSIONAL IDENTITY</span><h1>YOUR <em>PROFESSIONAL</em> SIGNAL.</h1><p>Not a résumé. Not a copy of a traditional CV. A living identity that shows what you build, how you think, what you value and where you are going.</p></div><div class="wpv-actions"><button class="wpv-btn" type="button" data-home>← HOME</button><button class="wpv-btn primary" type="button" data-edit>EDIT IDENTITY</button></div></header>
      <section class="wpv-hero"><div class="wpv-grid-bg"></div><div class="wpv-avatar">${esc((profile.name || 'W').slice(0,1).toUpperCase())}</div><div class="wpv-main"><span class="wpv-kicker">WOLVEX / MEMBER IDENTITY</span><h2>${esc(profile.name)}</h2><div class="wpv-handle">${esc(profile.handle)}</div><h3>${esc(profile.headline)}</h3><div class="wpv-meta"><span class="wpv-chip">⌖ ${esc(profile.location || 'LOCATION NOT SET')}</span><span class="wpv-chip">◈ ${esc(profile.industry || 'CREATIVE TECHNOLOGY')}</span><span class="wpv-chip">◉ ${esc(profile.availability || 'OPEN TO OPPORTUNITIES')}</span>${profile.pronouns ? `<span class="wpv-chip">${esc(profile.pronouns)}</span>` : ''}</div></div><div class="wpv-signal"><span class="wpv-dot"></span><strong>PRO SIGNAL</strong><b>${strength}%</b><span>IDENTITY STRENGTH</span><div class="wpv-progress"><i style="width:${strength}%"></i></div></div></section>
      <section class="wpv-statbar"><div><strong>${esc(profile.years || '—')}</strong><span>YEARS EXPERIENCE</span></div><div><strong>${esc(profile.projects || '—')}</strong><span>PROJECTS</span></div><div><strong>${profile.skills.length}</strong><span>CORE SKILLS</span></div><div><strong>${profile.certificates.length}</strong><span>CREDENTIALS</span></div></section>

      <section class="wpv-section">${sectionHead('01','OVERVIEW','About','YOUR STORY')}<div class="wpv-about">${esc(profile.about)}</div><div class="wpv-tags">${chips(profile.skills)}</div></section>
      <section class="wpv-section">${sectionHead('02','CAREER','Experience','YOUR JOURNEY')}${profile.experience.length ? `<div class="wpv-list">${profile.experience.map(item => `<article class="wpv-item"><div class="wpv-item-top"><strong>${esc(item.role)}</strong><time>${esc(item.period)}</time></div><span>${esc(item.company)}</span>${item.description ? `<small>${esc(item.description)}</small>` : ''}</article>`).join('')}</div>` : '<div class="wpv-empty">No experience added yet. Use EDIT IDENTITY to build your career timeline.</div>'}</section>
      <div class="wpv-two"><section class="wpv-section">${sectionHead('03','LEARNING','Education','KNOWLEDGE')}${profile.education.length ? `<div class="wpv-list">${profile.education.map(item => `<article class="wpv-item"><strong>${esc(item.degree)}</strong><span>${esc(item.school)}</span><small>${esc(item.period)}</small></article>`).join('')}</div>` : '<div class="wpv-empty">Add degrees, institutions or training.</div>'}</section><section class="wpv-section">${sectionHead('04','IMPACT','Achievements','RESULTS')}${profile.achievements.length ? `<div class="wpv-list">${profile.achievements.map((item,i) => `<article class="wpv-item"><div class="wpv-item-top"><strong>${esc(String(i+1).padStart(2,'0'))} · ${esc(item.title)}</strong><time>${esc(item.year)}</time></div><small>${esc(item.detail)}</small></article>`).join('')}</div>` : '<div class="wpv-empty">Add wins, launches, milestones or measurable impact.</div>'}</section></div>
      <section class="wpv-section">${sectionHead('05','PROOF','Certificates & Credentials','CREDIBILITY')}${profile.certificates.length ? `<div class="wpv-card-grid">${profile.certificates.map(item => `<article class="wpv-mini-card"><em>CREDENTIAL</em><strong>${esc(item.name)}</strong><span>${esc(item.issuer)}${item.year ? ` • ${esc(item.year)}` : ''}</span></article>`).join('')}</div>` : '<div class="wpv-empty">Add certifications, awards or credentials.</div>'}</section>
      <section class="wpv-section">${sectionHead('06','GLOBAL','Languages','HOW I CONNECT')}<div class="wpv-tags">${chips(profile.languages, true)}</div></section>
      <section class="wpv-section">${sectionHead('07','PERSONALITY','Who I Am','PERSONAL SIGNAL')}<div class="wpv-two"><div class="wpv-item"><strong>PERSONALITY</strong><span>${esc(profile.personality)}</span></div><div class="wpv-item"><strong>WORK STYLE</strong><span>${esc(profile.workStyle)}</span></div><div class="wpv-item"><strong>PREFERRED ENVIRONMENT</strong><span>${esc(profile.environment)}</span></div><div class="wpv-item"><strong>COMMUNICATION</strong><span>${esc(profile.communicationStyle)}</span></div></div></section>
      <section class="wpv-section">${sectionHead('08','SIGNAL','Strengths, Values & Interests','THE HUMAN SIDE')}<div class="wpv-two"><div><div class="wpv-kicker">STRENGTHS</div><div class="wpv-tags">${chips(profile.strengths)}</div></div><div><div class="wpv-kicker">SOFT SKILLS</div><div class="wpv-tags">${chips(profile.softSkills)}</div></div><div><div class="wpv-kicker">VALUES</div><div class="wpv-tags">${chips(profile.values, true)}</div></div><div><div class="wpv-kicker">HOBBIES & INTERESTS</div><div class="wpv-tags">${chips([...profile.hobbies, ...profile.interests])}</div></div></div></section>
      <section class="wpv-section">${sectionHead('09','FAVORITES','Personal Preferences','SMALL DETAILS')}<div class="wpv-card-grid"><article class="wpv-mini-card"><em>COLOR</em><strong>${esc(profile.favoriteColor || '—')}</strong><span>VISUAL PREFERENCE</span></article><article class="wpv-mini-card"><em>GENRE</em><strong>${esc(profile.favoriteGenre || '—')}</strong><span>FAVORITE GENRE</span></article><article class="wpv-mini-card"><em>TOOL</em><strong>${esc(profile.favoriteTool || '—')}</strong><span>GO-TO TOOL</span></article><article class="wpv-mini-card"><em>PLATFORM</em><strong>${esc(profile.favoritePlatform || '—')}</strong><span>FAVORITE PLATFORM</span></article></div></section>
      <section class="wpv-section">${sectionHead('10','DIRECTION','Goals & Future','WHERE I AM GOING')}<div class="wpv-about">${esc(profile.goals)}</div></section>
      <section class="wpv-section">${sectionHead('11','PROJECTS','Featured Work','PROOF OF PRACTICE')}${profile.projectsList.length ? `<div class="wpv-card-grid">${profile.projectsList.map(item => `<article class="wpv-mini-card"><em>${esc(item.role || 'PROJECT')}</em><strong>${esc(item.title)}</strong><span>${item.url ? 'PROJECT LINK AVAILABLE' : 'FEATURED WORK'}</span></article>`).join('')}</div>` : '<div class="wpv-empty">Add featured projects to show the work behind your identity.</div>'}</section>
      <footer class="wpv-footer"><span>WOLVEX.VIP / PROFESSIONAL IDENTITY</span><span>BUILT FOR PEOPLE WHO BUILD.</span></footer>
    </div>`;
  document.body.appendChild(page);
  page.querySelector('[data-home]').onclick = () => { location.hash = '#/home'; };
  page.querySelector('[data-edit]').onclick = () => editor(profile);
}

window.addEventListener('hashchange', render);
window.addEventListener('pageshow', render);
document.addEventListener('DOMContentLoaded', render, { once: true });
render();
