import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import './home-community-cards.css';

function CommunityCard({ card, index, onOpen }) {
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

  return <article ref={cardRef} className="home-community-card animate__animated animate__fadeInUp" style={{ animationDelay: `${220 + index * 90}ms`, animationFillMode: 'both' }} onClick={() => onOpen(card)} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen(card); } }}>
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

function StoryViewer({ user, onClose }) {
  const [index, setIndex] = useState(0);
  const stories = user?.stories || [];
  const current = stories[index];

  useEffect(() => {
    if (!current) return undefined;
    let closed = false;
    const markViewed = async () => {
      const { data: { user: sessionUser } } = await supabase.auth.getUser();
      if (!sessionUser) return;
      await supabase.from('story_views').upsert({ story_id: current.id, viewer_id: sessionUser.id, viewed_at: new Date().toISOString() });
    };
    void markViewed();
    const timer = setTimeout(() => {
      if (closed) return;
      setIndex((value) => {
        if (value + 1 < stories.length) return value + 1;
        onClose();
        return value;
      });
    }, current.media_type === 'video' ? 15000 : 5000);
    return () => {
      closed = true;
      clearTimeout(timer);
    };
  }, [current, onClose, stories.length]);

  if (!current) return null;

  return <div style={{ position: 'fixed', inset: 0, zIndex: 99999, background: 'rgba(0,0,0,.92)', display: 'grid', placeItems: 'center', padding: 24 }} onClick={onClose}>
    <div style={{ position: 'relative', width: 'min(430px, 92vw)', height: 'min(780px, 88vh)', overflow: 'hidden', borderRadius: 24, background: '#050505', boxShadow: '0 30px 100px rgba(0,0,0,.6)' }} onClick={(event) => event.stopPropagation()}>
      <div style={{ position: 'absolute', left: 12, right: 12, top: 10, zIndex: 3, display: 'flex', gap: 4 }}>
        {stories.map((story, storyIndex) => <span key={story.id} style={{ flex: 1, height: 3, borderRadius: 99, background: storyIndex <= index ? '#fff' : 'rgba(255,255,255,.35)' }} />)}
      </div>
      <button type="button" onClick={onClose} aria-label="Close story" style={{ position: 'absolute', top: 24, right: 14, zIndex: 4, width: 36, height: 36, border: 0, borderRadius: 999, background: 'rgba(0,0,0,.35)', color: '#fff', fontSize: 24, cursor: 'pointer' }}>×</button>
      <div style={{ position: 'absolute', top: 22, left: 16, zIndex: 4, display: 'flex', alignItems: 'center', gap: 10, color: '#fff' }}>
        <img src={user.image} alt="" style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover' }} />
        <div><strong style={{ display: 'block', fontSize: 13 }}>{user.name}</strong><span style={{ display: 'block', fontSize: 11, opacity: .7 }}>{current.caption || 'WOLVEX STORY'}</span></div>
      </div>
      {current.media_type === 'video' ? <video src={current.media_url} autoPlay playsInline controls style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#000' }} /> : <img src={current.media_url} alt={current.caption || `${user.name} story`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
      <button type="button" aria-label="Previous story" onClick={() => setIndex((value) => Math.max(0, value - 1))} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', width: 42, height: 60, border: 0, background: 'transparent', color: '#fff', fontSize: 34, cursor: 'pointer' }}>‹</button>
      <button type="button" aria-label="Next story" onClick={() => { if (index + 1 < stories.length) setIndex((value) => value + 1); else onClose(); }} style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', width: 42, height: 60, border: 0, background: 'transparent', color: '#fff', fontSize: 34, cursor: 'pointer' }}>›</button>
    </div>
  </div>;
}

export default function HomeCommunityCards() {
  const scrollerRef = useRef(null);
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);

  useEffect(() => {
    let mounted = true;
    const loadStories = async () => {
      const now = new Date().toISOString();
      const { data, error } = await supabase.from('stories').select('id,user_id,media_url,media_type,caption,created_at,expires_at,profiles!stories_user_id_fkey(id,username,display_name,avatar_url,bio)').gt('expires_at', now).order('created_at', { ascending: true }).limit(100);
      if (error || !mounted) return;
      const grouped = new Map();
      for (const story of data || []) {
        const profile = story.profiles || {};
        if (!grouped.has(story.user_id)) {
          grouped.set(story.user_id, { id: story.user_id, name: profile.display_name || profile.username || 'WOLVEX', username: profile.username || '', subtitle: profile.bio || 'WOLVEX CREATOR', image: profile.avatar_url || '', stories: [] });
        }
        grouped.get(story.user_id).stories.push({ id: story.id, media_url: story.media_url, media_type: story.media_type, caption: story.caption || '', created_at: story.created_at, expires_at: story.expires_at });
      }
      setUsers([...grouped.values()].sort((a, b) => new Date(b.stories[b.stories.length - 1].created_at) - new Date(a.stories[a.stories.length - 1].created_at)).slice(0, 24));
    };
    void loadStories();
    const channel = supabase.channel('wolvex-home-stories').on('postgres_changes', { event: '*', schema: 'public', table: 'stories' }, loadStories).subscribe();
    const timer = setInterval(loadStories, 60000);
    return () => { mounted = false; clearInterval(timer); supabase.removeChannel(channel); };
  }, []);

  const scroll = (direction) => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.min(324, el.clientWidth * 0.82);
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  const openUser = (user) => setSelectedUser(user);

  return <>
    {users.length > 0 && <section className="home-community-cards" aria-label="WOLVEX Stories">
      <button type="button" className="home-community-scroll-arrow home-community-scroll-arrow-left" aria-label="Scroll stories left" onClick={() => scroll(-1)}>←</button>
      <div ref={scrollerRef} className="home-community-cards-viewport">
        <div className="home-community-cards-track">
          {users.map((user, index) => <CommunityCard key={user.id} card={user} index={index} onOpen={openUser} />)}
        </div>
      </div>
      <button type="button" className="home-community-scroll-arrow home-community-scroll-arrow-right" aria-label="Scroll stories right" onClick={() => scroll(1)}>→</button>
    </section>}
    {selectedUser && <StoryViewer user={selectedUser} onClose={() => setSelectedUser(null)} />}
  </>;
}
