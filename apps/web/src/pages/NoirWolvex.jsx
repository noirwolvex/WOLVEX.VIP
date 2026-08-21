import React from 'react';
import '../noir-wolvex-cards.css';

const cards = ['CARD 01','CARD 02','CARD 03'];

export default function NoirWolvex(){
  return <section className="noir-wolvex-page">
    <div className="noir-wolvex-orb"/>
    <p className="dashboard-kicker">NOIR / WOLVEX</p>
    <h1>NOIR <em>WOLVEX</em></h1>
    <p className="noir-wolvex-lead">The creative core of the WOLVEX universe.</p>

    <div className="noir-wolvex-cards">
      {cards.map((label,index)=><article className="noir-wolvex-card" key={label}>
        <div className="noir-card-top">
          <span className="noir-card-index">{String(index+1).padStart(2,'0')}</span>
          <span className="noir-card-signal"><i/> LIVE</span>
        </div>

        <div className="noir-card-avatar-wrap">
          <div className="noir-card-avatar"><span>IMAGE</span></div>
        </div>

        <div className="noir-card-content">
          <span className="noir-card-label">{label}</span>
          <h2 className="noir-card-name">USER NAME</h2>
          <div className="noir-card-symbol"><span>•••</span></div>
        </div>

        <div className="noir-card-footer">
          <span>NOIR</span>
          <span className="noir-card-line"/>
          <span>WOLVEX</span>
        </div>
      </article>)}
    </div>

    {/* Keeps the existing live Global Chat module mount point. */}
    <div className="noir-wolvex-grid" aria-hidden="true" />
  </section>
}
