import React from 'react';
import './home-identity-flip-card.css';

export default function HomeIdentityFlipCard(){
  return (
    <div className="home-identity-flip-card animate__animated animate__fadeInRight" style={{ animationDelay: '120ms', animationFillMode: 'both' }} aria-label="WOLVEX identity card">
      <div className="home-identity-flip-inner">
        <article className="home-identity-face home-identity-front">
          <div className="home-identity-noise" />
          <div className="home-identity-topline">
            <span>WOLVEX / IDENTITY</span>
            <span className="home-identity-live"><i /> LIVE</span>
          </div>
          <div className="home-identity-mark">W</div>
          <div className="home-identity-title">PRIVATE<br/><em>ACCESS</em></div>
          <div className="home-identity-rule" />
          <div className="home-identity-meta">
            <span>NOIR WOLVEX</span>
            <span>2026</span>
          </div>
          <div className="home-identity-sheen" />
        </article>

        <article className="home-identity-face home-identity-back">
          <div className="home-identity-noise" />
          <div className="home-identity-topline">
            <span>WOLVEX / SYSTEM</span>
            <span>ACCESS // 01</span>
          </div>
          <div className="home-identity-back-grid" />
          <div className="home-identity-back-center">
            <span className="home-identity-back-code">W·V·X</span>
            <strong>ONE IDENTITY.<br/>ONE UNIVERSE.</strong>
            <small>SOCIAL · CREATOR · WORK · AI</small>
          </div>
          <div className="home-identity-backline"><span>SECURE SESSION</span><span>WOLVEX.VIP</span></div>
          <div className="home-identity-sheen" />
        </article>
      </div>
    </div>
  );
}
