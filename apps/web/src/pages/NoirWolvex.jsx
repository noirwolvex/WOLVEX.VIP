import React from 'react';
import '../noir-wolvex-cards.css';

const features = [
  { icon: '✦', label: 'Creative', target: 'creator' },
  { icon: '◈', label: 'Social', target: 'member' },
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

export default function NoirWolvex() {
  const handleFeatureClick = (target) => {
    const page = document.querySelector('.noir-wolvex-page');
    if (!page) return;

    const card = page.querySelector(`[data-noir-section="${target}"]`);
    const section = target === 'community'
      ? page.closest('.dashboard-center')?.querySelector('.noir-global-chat')
      : card;

    section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                handleFeatureClick(f.target);
              }
            }}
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
            data-noir-section={card.label.toLowerCase() === 'creator' ? 'creator' : card.label.toLowerCase() === 'professional' ? 'professional' : 'member'}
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
    </section>
  );
}
