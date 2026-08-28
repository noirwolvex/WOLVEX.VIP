import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import ObsidianHall from '../components/ObsidianHall';
import NoirRustSection from '../components/NoirRustSection';
import '../noir-wolvex-cards.css';

const features = [
  { icon: '✦', label: 'Creative', target: 'creative' },
  { icon: '◈', label: 'Social', target: 'social' },
  { icon: '◆', label: 'Professional', target: 'professional' },
  { icon: '✧', label: 'Community', target: 'community' },
];

export default function NoirWolvex() {
  const [cards, setCards] = useState([]);

  useEffect(() => {
    let mounted = true;
    const loadCards = async () => {
      const { data, error } = await supabase
        .from('noir_wolvex_cards')
        .select('slot,label,role,glyph,reach,works,rating,is_live,profiles(id,username,display_name,avatar_url)')
        .eq('is_live', true)
        .order('slot', { ascending: true });
      if (!mounted || error) return;
      setCards(data || []);
    };
    void loadCards();
    return () => { mounted = false; };
  }, []);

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
            tabIndex={0}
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
            key={card.slot}
            data-noir-section={card.label.toLowerCase()}
          >
            <div className="noir-card-glow" aria-hidden="true" />

            <div className="noir-card-top">
              <span className="noir-card-index">{String(index + 1).padStart(2, '0')}</span>
              <span className="noir-card-signal"><i />LIVE</span>
            </div>

            <div className="noir-card-avatar-wrap">
              <div className="noir-card-avatar">
                {card.profiles?.avatar_url ? (
                  <img src={card.profiles.avatar_url} alt="" />
                ) : (
                  <span className="noir-card-glyph" aria-hidden="true">{card.glyph}</span>
                )}
              </div>
            </div>

            <div className="noir-card-content">
              <span className="noir-card-label">{card.label}</span>
              <h2 className="noir-card-name">{card.profiles?.display_name || card.profiles?.username || 'USER NAME'}</h2>
              <span className="noir-card-role">{card.role}</span>
            </div>

            <div className="noir-card-stats">
              <div className="noir-card-stat">
                <i className="noir-card-stat-icon" aria-hidden="true">◈</i>
                <strong>{card.reach}</strong>
                <span>Reach</span>
              </div>
              <div className="noir-card-stat">
                <i className="noir-card-stat-icon" aria-hidden="true">✦</i>
                <strong>{card.works}</strong>
                <span>Works</span>
              </div>
              <div className="noir-card-stat">
                <i className="noir-card-stat-icon" aria-hidden="true">★</i>
                <strong>{Number(card.rating).toFixed(1)}</strong>
                <span>Rating</span>
              </div>
            </div>

            <div className="noir-card-footer">
              <span>NOIR</span>
              <span className="noir-card-line" />
              <span>WOLVEX</span>
            </div>
          </article>
        ))}
      </div>

      {/* The virtual gallery tour lives directly under the three identity cards. */}
      <ObsidianHall />

      {/* Rust performance layer / engineering section. */}
      <NoirRustSection />

      {/* Keeps the existing live Global Chat module mount point. */}
      <div className="noir-wolvex-grid" aria-hidden="true" />
    </section>
  );
}
