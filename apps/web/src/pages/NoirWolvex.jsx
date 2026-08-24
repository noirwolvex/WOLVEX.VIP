import React from 'react';
import '../noir-wolvex-cards.css';

const features = [
  { icon: '✦', label: 'Creative', target: 'creative' },
  { icon: '◈', label: 'Social', target: 'social' },
  { icon: '◆', label: 'Professional', target: 'professional' },
  { icon: '✧', label: 'Community', target: 'community' },
];

const cards = [
  {
    label: 'CREATOR',
    role: 'Visionary',
    glyph: '✦',
    stats: [
      { icon: '◈', value: '12.4K', label: 'Reach' },
      { icon: '✦', value: '860', label: 'Works' },
      { icon: '★', value: '4.9', label: 'Rating' },
    ],
  },
  {
    label: 'PROFESSIONAL',
    role: 'Architect',
    glyph: '◆',
    stats: [
      { icon: '◈', value: '8.1K', label: 'Reach' },
      { icon: '✦', value: '512', label: 'Works' },
      { icon: '★', value: '5.0', label: 'Rating' },
    ],
  },
  {
    label: 'MEMBER',
    role: 'Pioneer',
    glyph: '✧',
    stats: [
      { icon: '◈', value: '20.7K', label: 'Reach' },
      { icon: '✦', value: '1.2K', label: 'Works' },
      { icon: '★', value: '4.8', label: 'Rating' },
    ],
  },
];

const sectionContent = {
  creative: {
    icon: '✦',
    eyebrow: '01 / CREATIVE',
    title: 'Create without limits.',
    description: 'A dedicated space for the creative side of WOLVEX — ideas, visual work, motion, experiments and the tools behind them.',
    actions: [
      { label: 'OPEN CREATIVE STUDIO', href: '#/drawing' },
      { label: 'EXPLORE CREATIVE WORK', href: '#/explore' },
    ],
  },
  social: {
    icon: '◈',
    eyebrow: '02 / SOCIAL',
    title: 'Stay connected.',
    description: 'Your social side of WOLVEX — discover people, posts, conversations and the content moving through the network.',
    actions: [
      { label: 'OPEN HOME', href: '#/home' },
      { label: 'EXPLORE', href: '#/explore' },
    ],
  },
  professional: {
    icon: '◆',
    eyebrow: '03 / PROFESSIONAL',
    title: 'Build your professional signal.',
    description: 'Your professional identity, experience, skills, projects and direction — presented as one focused profile.',
    actions: [
      { label: 'OPEN PROFESSIONAL PROFILE', href: '#/professional-profile' },
      { label: 'VIEW PROJECTS', href: '#/professional-profile' },
    ],
  },
  community: {
    icon: '✧',
    eyebrow: '04 / COMMUNITY',
    title: 'Build together.',
    description: 'The community side of WOLVEX — shared spaces, conversations and people building the universe together.',
    actions: [
      { label: 'OPEN COMMUNITY HUB', href: '#/community' },
      { label: 'JUMP TO GLOBAL CHAT', href: '#noir-global-chat' },
    ],
  },
};

export default function NoirWolvex() {
  const handleFeatureClick = (target) => {
    const section = document.getElementById(`noir-feature-section-${target}`);
    section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleFeatureKeyDown = (event, target) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleFeatureClick(target);
    }
  };

  return (
    <section className="noir-wolvex-page">
      <div className="noir-wolvex-orb" />
      <div className="noir-wolvex-aurora" aria-hidden="true" />

      <p className="dashboard-kicker">NOIR / WOLVEX</p>
      <h1>NOIR <em>WOLVEX</em></h1>
      <p className="noir-wolvex-lead">The creative core of the WOLVEX universe.</p>

      <div className="noir-wolvex-features" role="list">
        {features.map((f) => (
          <span
            className="noir-feature"
            role="listitem"
            key={f.label}
            onClick={() => handleFeatureClick(f.target)}
            tabIndex={0}
            onKeyDown={(event) => handleFeatureKeyDown(event, f.target)}
            aria-label={`Open ${f.label} section`}
          >
            <i className="noir-feature-icon" aria-hidden="true">{f.icon}</i>
            <span>{f.label}</span>
          </span>
        ))}
      </div>

      <div className="noir-wolvex-cards">
        {cards.map((card, index) => (
          <article
            className="noir-wolvex-card"
            key={card.label}
            data-noir-section={card.label.toLowerCase()}
          >
            <div className="noir-card-glow" aria-hidden="true" />

            <div className="noir-card-top">
              <span className="noir-card-index">{String(index + 1).padStart(2, '0')}</span>
              <span className="noir-card-signal"><i />LIVE</span>
            </div>

            <div className="noir-card-avatar-wrap">
              <div className="noir-card-avatar">
                <span className="noir-card-glyph" aria-hidden="true">{card.glyph}</span>
              </div>
            </div>

            <div className="noir-card-content">
              <span className="noir-card-label">{card.label}</span>
              <h2 className="noir-card-name">USER NAME</h2>
              <span className="noir-card-role">{card.role}</span>
            </div>

            <div className="noir-card-stats">
              {card.stats.map((stat) => (
                <div className="noir-card-stat" key={stat.label}>
                  <i className="noir-card-stat-icon" aria-hidden="true">{stat.icon}</i>
                  <strong>{stat.value}</strong>
                  <span>{stat.label}</span>
                </div>
              ))}
            </div>

            <div className="noir-card-footer">
              <span>NOIR</span>
              <span className="noir-card-line" />
              <span>WOLVEX</span>
            </div>
          </article>
        ))}
      </div>

      {/* Keeps the existing live Global Chat module mount point. */}
      <div className="noir-wolvex-grid" aria-hidden="true" />

      {/* Existing feature sections intentionally stay AFTER Global Chat. */}
      <div className="noir-wolvex-feature-sections">
        {features.map((feature) => {
          const section = sectionContent[feature.target];
          return (
            <section
              className="noir-feature-section"
              id={`noir-feature-section-${feature.target}`}
              key={feature.target}
            >
              <div className="noir-feature-section-icon" aria-hidden="true">{section.icon}</div>
              <div className="noir-feature-section-copy">
                <span className="noir-feature-section-eyebrow">{section.eyebrow}</span>
                <h2>{section.title}</h2>
                <p>{section.description}</p>
                <div className="noir-feature-section-actions">
                  {section.actions.map((action) => (
                    <a className="noir-feature-section-action" href={action.href} key={action.label}>
                      {action.label} ↗
                    </a>
                  ))}
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}
