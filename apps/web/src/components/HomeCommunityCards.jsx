import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import './home-community-cards.css';

function activeStreak(row) {
  if (!row?.current_streak || !row?.last_story_date) return 0;
  const today = new Date().toISOString().slice(0, 10);
  const last = String(row.last_story_date).slice(0, 10);
  const diff = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${last}T00:00:00Z`)) / 86400000);
  return diff <= 1 ? row.current_streak : 0;
}

function CommunityCard({ card, index, onOpen, onAddStory }) {
  const cardRef = useRef(null);
  useEffect(() => {
    const element = cardRef.current;
    if (!element) return undefined;
    let frame = 0, targetRotateX = 0, targetRotateY = 0, rotateX = 0, rotateY = 0, targetBlobX = 0, targetBlobY = 0, blobX = 0, blobY = 0, targetScale = 1, scale = 1, hovering = false;
    const blob = element.querySelector('.home-community-gold-blob');
    /* Same easing math as before — the loop now parks itself once the card is
       back at rest instead of running a rAF per card forever. */
    const animate = () => {
      frame = 0;
      const ease = hovering ? 0.09 : 0.06;
      rotateX += (targetRotateX - rotateX) * ease;
      rotateY += (targetRotateY - rotateY) * ease;
      blobX += (targetBlobX - blobX) * 0.08;
      blobY += (targetBlobY - blobY) * 0.08;
      scale += (targetScale - scale) * 0.08;
      const resting = !hovering && Math.abs(rotateX) < 0.01 && Math.abs(rotateY) < 0.01 && Math.abs(blobX) < 0.05 && Math.abs(blobY) < 0.05 && Math.abs(scale - 1) < 0.001;
      if (resting) { rotateX = 0; rotateY = 0; blobX = 0; blobY = 0; scale = 1; }
      element.style.transform = `perspective(1200px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(${hovering ? -16 : 0}px) scale(${scale})`;
      if (blob) blob.style.transform = `translate(-50%, -50%) translate3d(${blobX}px, ${blobY}px, 0) scale(${hovering ? 1.35 : 1})`;
      if (!resting) frame = requestAnimationFrame(animate);
    };
    const kick = () => { if (!frame) frame = requestAnimationFrame(animate); };
    const onMouseEnter = () => { hovering = true; targetScale = 1.045; kick(); };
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
      kick();
    };
    const onMouseLeave = () => {
      hovering = false;
      targetRotateX = 0; targetRotateY = 0; targetBlobX = 0; targetBlobY = 0; targetScale = 1;
      element.style.setProperty('--home-community-mouse-x', '50%');
      element.style.setProperty('--home-community-mouse-y', '50%');
      element.style.removeProperty('--home-community-shadow');
      kick();
    };
    element.addEventListener('mouseenter', onMouseEnter);
    element.addEventListener('mousemove', onMouseMove);
    element.addEventListener('mouseleave', onMouseLeave);
    kick();
    return () => { cancelAnimationFrame(frame); element.removeEventListener('mouseenter', onMouseEnter); element.removeEventListener('mousemove', onMouseMove); element.removeEventListener('mouseleave', onMouseLeave); };
  }, []);
  const handleOpen = () => card.isCurrentUser ? onAddStory?.(card) : onOpen?.(card);
  const streak = activeStreak(card.streak);
  const subtitle = card.isCurrentUser ? 'Add Story' : card.subtitle;
  return <article ref={cardRef} data-cine-self={card.isCurrentUser ? '1' : undefined} className="home-community-card animate__animated animate__fadeInUp" style={{ animationDelay: `${220 + index * 90}ms`, animationFillMode: 'both' }} onClick={handleOpen} role="button" tabIndex={0} title={card.isCurrentUser ? 'Add Story' : `Open ${card.name}'s Story`} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); handleOpen(); } }}>
    <div className="home-community-card-noise" /><div className="home-community-gold-glow" /><div className="home-community-gold-blob" /><div className="home-community-glass-surface" /><div className="home-community-mouse-light" />
    <div className="home-community-card-content"><div className="home-community-avatar-wrap"><img className="home-community-avatar" src={card.image} alt={`${card.name} avatar`} /></div><h2>{card.name}</h2><p className="home-community-subtitle">{subtitle}{streak > 0 ? ` · 🔥 ${streak}` : ''}</p></div>
    <div className="home-community-highlight-top" /><div className="home-community-highlight-left" />
  </article>;
}

function StoryViewer({ user, onClose, onAddStory }) {
  const [index, setIndex] = useState(0);
  const stories = user?.stories || [];
  const current = stories[index];
  const streak = activeStreak(user?.streak);
  useEffect(() => {
    if (!current) return undefined;
    let closed = false;
    const markViewed = async () => { const { data: { user: sessionUser } } = await supabase.auth.getUser(); if (sessionUser) await supabase.from('story_views').upsert({ story_id: current.id, viewer_id: sessionUser.id, viewed_at: new Date().toISOString() }); };
    void markViewed();
    const timer = setTimeout(() => { if (closed) return; setIndex((value) => { if (value + 1 < stories.length) return value + 1; onClose(); return value; }); }, current.media_type === 'video' ? 15000 : 5000);
    return () => { closed = true; clearTimeout(timer); };
  }, [current, onClose, stories.length]);
  if (!current) return null;
  return <div style={{ position: 'fixed', inset: 0, zIndex: 99999, background: 'rgba(0,0,0,.92)', display: 'grid', placeItems: 'center', padding: 24 }} onClick={onClose}>
    <div style={{ position: 'relative', width: 'min(430px, 92vw)', height: 'min(780px, 88vh)', overflow: 'hidden', borderRadius: 24, background: '#050505', boxShadow: '0 30px 100px rgba(0,0,0,.6)' }} onClick={(event) => event.stopPropagation()}>
      <div style={{ position: 'absolute', left: 12, right: 12, top: 10, zIndex: 3, display: 'flex', gap: 4 }}>{stories.map((story, storyIndex) => <span key={story.id} style={{ flex: 1, height: 3, borderRadius: 99, background: storyIndex <= index ? '#fff' : 'rgba(255,255,255,.35)' }} />)}</div>
      <button type="button" onClick={onClose} aria-label="Close story" style={{ position: 'absolute', top: 24, right: 14, zIndex: 4, width: 36, height: 36, border: 0, borderRadius: 999, background: 'rgba(0,0,0,.35)', color: '#fff', fontSize: 24, cursor: 'pointer' }}>×</button>
      {user.isCurrentUser && <button type="button" onClick={() => onAddStory?.(user)} aria-label="Add more stories" style={{ position: 'absolute', top: 24, right: 58, zIndex: 4, width: 36, height: 36, border: 0, borderRadius: 999, background: 'rgba(0,0,0,.35)', color: '#fff', fontSize: 22, cursor: 'pointer' }}>+</button>}
      <div style={{ position: 'absolute', top: 22, left: 16, right: 100, zIndex: 4, display: 'flex', alignItems: 'center', gap: 10, color: '#fff' }}><img src={user.image} alt="" style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover' }} /><div><strong style={{ display: 'block', fontSize: 13 }}>{user.name}</strong><span style={{ display: 'block', fontSize: 11, opacity: .7 }}>{current.caption || 'WOLVEX STORY'}</span></div>{streak > 0 && <span style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 800, color: '#ffd166', whiteSpace: 'nowrap' }}>🔥 {streak} DAY STREAK</span>}</div>
      {current.media_type === 'video' ? <video src={current.media_url} autoPlay playsInline controls style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#000' }} /> : <img src={current.media_url} alt={current.caption || `${user.name} story`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
      <button type="button" aria-label="Previous story" onClick={() => setIndex((value) => Math.max(0, value - 1))} style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', width: 42, height: 60, border: 0, background: 'transparent', color: '#fff', fontSize: 34, cursor: 'pointer' }}>‹</button>
      <button type="button" aria-label="Next story" onClick={() => { if (index + 1 < stories.length) setIndex((value) => value + 1); else onClose(); }} style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', width: 42, height: 60, border: 0, background: 'transparent', color: '#fff', fontSize: 34, cursor: 'pointer' }}>›</button>
    </div>
  </div>;
}

export default function HomeCommunityCards() {
  const scrollerRef = useRef(null);
  const fileRef = useRef(null);
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [uploading, setUploading] = useState(false);

  const loadStories = async () => {
    const { data: auth } = await supabase.auth.getUser();
    const sessionUser = auth?.user || null;
    if (sessionUser) {
      const { data: profile } = await supabase.from('profiles').select('id,username,display_name,avatar_url,bio').eq('id', sessionUser.id).maybeSingle();
      const { data: ownStreak } = await supabase.from('story_streaks').select('user_id,current_streak,longest_streak,last_story_date,updated_at').eq('user_id', sessionUser.id).maybeSingle();
      setCurrentUser({ id: sessionUser.id, name: profile?.display_name || profile?.username || 'WOLVEX', username: profile?.username || '', subtitle: profile?.bio || 'Add Story', image: profile?.avatar_url || sessionUser.user_metadata?.avatar_url || '', stories: [], streak: ownStreak || null, isCurrentUser: true });
    } else setCurrentUser(null);
    const now = new Date().toISOString();
    const [{ data, error }, { data: streakData }] = await Promise.all([
      supabase.from('stories').select('id,user_id,media_url,media_type,caption,created_at,expires_at,profiles!stories_user_id_fkey(id,username,display_name,avatar_url,bio)').gt('expires_at', now).order('created_at', { ascending: true }).limit(100),
      supabase.from('story_streaks').select('user_id,current_streak,longest_streak,last_story_date,updated_at').limit(1000),
    ]);
    if (error) return;
    const streakByUser = new Map((streakData || []).map((row) => [row.user_id, row]));
    const grouped = new Map();
    for (const story of data || []) {
      const profile = story.profiles || {};
      if (!grouped.has(story.user_id)) grouped.set(story.user_id, { id: story.user_id, name: profile.display_name || profile.username || 'WOLVEX', username: profile.username || '', subtitle: profile.bio || 'WOLVEX CREATOR', image: profile.avatar_url || '', stories: [], streak: streakByUser.get(story.user_id) || null, isCurrentUser: story.user_id === sessionUser?.id });
      grouped.get(story.user_id).stories.push({ id: story.id, media_url: story.media_url, media_type: story.media_type, caption: story.caption || '', created_at: story.created_at, expires_at: story.expires_at });
    }
    const storyUsers = [...grouped.values()].sort((a, b) => new Date(b.stories[b.stories.length - 1].created_at) - new Date(a.stories[a.stories.length - 1].created_at)).slice(0, 24);
    setCurrentUser((prev) => { if (!prev) return prev; const own = grouped.get(prev.id); return own ? { ...prev, ...own, streak: streakByUser.get(prev.id) || prev.streak, isCurrentUser: true } : { ...prev, streak: streakByUser.get(prev.id) || prev.streak }; });
    setUsers(storyUsers.filter((user) => user.id !== sessionUser?.id));
  };

  useEffect(() => {
    let mounted = true;
    const run = async () => { if (mounted) await loadStories(); };
    void run();
    const channel = supabase.channel('wolvex-home-stories').on('postgres_changes', { event: '*', schema: 'public', table: 'stories' }, () => { void loadStories(); }).subscribe();
    const streakChannel = supabase.channel('wolvex-story-streaks').on('postgres_changes', { event: '*', schema: 'public', table: 'story_streaks' }, () => { void loadStories(); }).subscribe();
    const timer = setInterval(() => { void loadStories(); }, 60000);
    return () => { mounted = false; clearInterval(timer); supabase.removeChannel(channel); supabase.removeChannel(streakChannel); };
  }, []);

  const addStory = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { window.dispatchEvent(new CustomEvent('wolvex:auth-required')); return; }
    const validFiles = files.filter((file) => file.type.startsWith('image/') || file.type.startsWith('video/'));
    if (!validFiles.length) return;
    try {
      setUploading(true);
      for (const file of validFiles) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
        const path = `${user.id}/${crypto.randomUUID()}-${safeName}`;
        const { error: uploadError } = await supabase.storage.from('story-media').upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) throw uploadError;
        const { data: publicUrl } = supabase.storage.from('story-media').getPublicUrl(path);
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        const mediaType = file.type.startsWith('video/') ? 'video' : 'image';
        const { error: insertError } = await supabase.from('stories').insert({ user_id: user.id, media_url: publicUrl.publicUrl, media_type: mediaType, expires_at: expiresAt });
        if (insertError) { await supabase.storage.from('story-media').remove([path]); throw insertError; }
      }
      await loadStories();
    } catch (error) {
      console.error('Unable to publish stories:', error);
      alert(error?.message || 'Unable to publish stories.');
    } finally { setUploading(false); }
  };

  const scroll = (direction) => { const el = scrollerRef.current; if (!el) return; const distance = Math.min(324, el.clientWidth * 0.82); el.scrollBy({ left: direction * distance, behavior: 'smooth' }); };
  const openUser = (user) => setSelectedUser(user);
  const openOwnStory = (user) => setSelectedUser(user);
  const chooseStoryFiles = () => fileRef.current?.click();
  const addMoreFromViewer = () => chooseStoryFiles();
  const cards = currentUser ? [currentUser, ...users] : users;

  return <>
    <input ref={fileRef} type="file" accept="image/*,video/*" multiple onChange={addStory} style={{ display: 'none' }} />
    {cards.length > 0 && <section className="home-community-cards" aria-label="WOLVEX Stories">
      <button type="button" className="home-community-scroll-arrow home-community-scroll-arrow-left" aria-label="Scroll stories left" onClick={() => scroll(-1)}>←</button>
      <div ref={scrollerRef} className="home-community-cards-viewport"><div className="home-community-cards-track">{cards.map((user, index) => <CommunityCard key={user.id} card={user} index={index} onOpen={openUser} onAddStory={openOwnStory} />)}</div></div>
      <button type="button" className="home-community-scroll-arrow home-community-scroll-arrow-right" aria-label="Scroll stories right" onClick={() => scroll(1)}>→</button>
    </section>}
    {uploading && <span aria-live="polite" style={{ position: 'fixed', left: '50%', bottom: 24, transform: 'translateX(-50%)', zIndex: 100000, padding: '8px 12px', borderRadius: 999, background: 'rgba(0,0,0,.75)', color: '#fff', fontSize: 12 }}>Uploading stories…</span>}
    {selectedUser && <StoryViewer user={selectedUser} onClose={() => setSelectedUser(null)} onAddStory={addMoreFromViewer} />}
  </>;
}
