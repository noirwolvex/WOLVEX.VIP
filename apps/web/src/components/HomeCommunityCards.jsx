import React, { useEffect, useRef } from 'react';
import './home-community-cards.css';

const CARDS = [
  { image: 'https://i.pravatar.cc/160?img=12', name: 'NOIR', subtitle: 'Creative Visionary & Artist' },
  { image: 'https://i.pravatar.cc/160?img=32', name: 'ALEX', subtitle: 'Digital Designer & Strategist' },
  { image: 'https://i.pravatar.cc/160?img=47', name: 'MAYA', subtitle: 'Visual Creator & Storyteller' },
  { image: 'https://i.pravatar.cc/160?img=5', name: 'LUNA', subtitle: 'Creative Director & Maker' },
  { image: 'https://i.pravatar.cc/160?img=15', name: 'ELI', subtitle: 'Motion Artist & Visual Thinker' },
  { image: 'https://i.pravatar.cc/160?img=25', name: 'NOVA', subtitle: 'Digital Artist & Explorer' },
];

function CommunityCard({ card, index }) {
  const cardRef = useRef(null);

  useEffect(() => {
    const element = cardRef.current;
    if (!element) return undefined;

    let frame = 0;
    let targetRotateX = 0;
    let targetRotateY = 0;
    let rotateX = 0;
    let rotateY = 0;
    let targetBlobX = 0;
    let targetBlobY = 0;
    let blobX = 0;
    let blobY = 0;
    let targetScale = 1;
    let scale = 1;
    let hovering = false;

    const animate = () => {
      const ease = hovering ? 0.09 : 0.06;
      rotateX += (targetRotateX - rotateX) * ease;
      rotateY += (targetRotateY - rotateY) * ease;
      blobX += (targetBlobX - blobX) * 0.08;
      blobY += (targetBlobY - blobY) * 0.08;
      scale += (targetScale - scale) * 0.08;
      element.style.transform = `perspective(1200px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(${hovering ? -16 : 0}px) scale(${scale})`;
      const blob = element.querySelector('.home-community-gold-blob');
      if (blob) blob.style.transform = `translate(-50%, -50%) translate3d(${blobX}px, ${blobY}px, 0) scale(${hovering ? 1.35 : 1})`;
      frame = requestAnimationFrame(animate);
    };

    const onMouseEnter = () => { hovering = true; targetScale = 1.045; };
    const onMouseMove = (event) => {
      const rect = element.getBoundingClientRect();
      const mouseX = event.clientX - rect.left;
      const mouseY = event.clientY - rect.top;
      const x = (mouseX - rect.width / 2) / (rect.width / 2);
      const y = (mouseY - rect.height / 2) / (rect.height / 2);
      targetRotateY = x * 11;
      targetRotateX = -y * 11;
      targetBlobX = x * 90;
      targetBlobY = y * 90;
      element.style.setProperty('--home-community-mouse-x', `${mouseX}px`);
      element.style.setProperty('--home-community-mouse-y', `${mouseY}px`);
      const glow = Math.max(0, 1 - Math.sqrt(x * x + y * y));
      element.style.setProperty('--home-community-shadow', `0 35px 100px rgba(0,0,0,0.65), 0 0 ${35 + glow * 45}px rgba(212,175,55,${0.12 + glow * 0.2}), inset 0 1px 0 rgba(255,255,255,0.8), inset 0 -1px 0 rgba(255,255,255,0.12)`);
    };
    const onMouseLeave = () => {
      hovering = false;
      targetRotateX = 0;
      targetRotateY = 0;
      targetBlobX = 0;
      targetBlobY = 0;
      targetScale = 1;
      element.style.setProperty('--home-community-mouse-x', '50%');
      element.style.setProperty('--home-community-mouse-y', '50%');
      element.style.removeProperty('--home-community-shadow');
    };

    element.addEventListener('mouseenter', onMouseEnter);
    element.addEventListener('mousemove', onMouseMove);
    element.addEventListener('mouseleave', onMouseLeave);
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener('mouseenter', onMouseEnter);
      element.removeEventListener('mousemove', onMouseMove);
      element.removeEventListener('mouseleave', onMouseLeave);
    };
  }, []);

  return <article ref={cardRef} className="home-community-card animate__animated animate__fadeInUp" style={{ animationDelay: `${220 + index * 90}ms`, animationFillMode: 'both' }}>
    <div className="home-community-card-noise" />
    <div className="home-community-gold-glow" />
    <div className="home-community-gold-blob" />
    <div className="home-community-glass-surface" />
    <div className="home-community-mouse-light" />
    <div className="home-community-card-content">
      <div className="home-community-avatar-wrap"><img className="home-community-avatar" src={card.image} alt={`${card.name} avatar`} /></div>
      <h2>{card.name}</h2>
      <p className="home-community-subtitle">{card.subtitle}</p>
    </div>
    <div className="home-community-highlight-top" />
    <div className="home-community-highlight-left" />
  </article>;
}

export default function HomeCommunityCards() {
  const scrollerRef = useRef(null);

  const scroll = (direction) => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.min(324, el.clientWidth * 0.82);
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return <section className="home-community-cards" aria-label="Community actions">
    <button type="button" className="home-community-scroll-arrow home-community-scroll-arrow-left" aria-label="Scroll communities left" onClick={() => scroll(-1)}>←</button>
    <div ref={scrollerRef} className="home-community-cards-viewport">
      <div className="home-community-cards-track">
        {CARDS.map((card, index) => <CommunityCard key={card.name} card={card} index={index} />)}
      </div>
    </div>
    <button type="button" className="home-community-scroll-arrow home-community-scroll-arrow-right" aria-label="Scroll communities right" onClick={() => scroll(1)}>→</button>
  </section>;
}
