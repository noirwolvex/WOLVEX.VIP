import React, { useEffect, useState } from 'react';
import './home-publish-card.css';

export default function HomePublishCard({ composer, setComposer, media, setMedia, publish, error }) {
  const [previewUrl, setPreviewUrl] = useState('');
  const isVideo = media?.type?.startsWith('video/');

  useEffect(() => {
    if (!media) {
      setPreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(media);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [media]);

  useEffect(() => {
    const element = document.querySelector('.home-media-publish');
    if (!element) return undefined;
    let frame = 0;
    let targetRotateX = 0;
    let targetRotateY = 0;
    let rotateX = 0;
    let rotateY = 0;
    let targetX = 50;
    let targetY = 50;
    let currentX = 50;
    let currentY = 50;
    let hovering = false;
    /* Same easing math as before — the loop parks once the card is level again
       instead of running a rAF for the lifetime of the page. */
    const animate = () => {
      frame = 0;
      const ease = hovering ? 0.11 : 0.06;
      rotateX += (targetRotateX - rotateX) * ease;
      rotateY += (targetRotateY - rotateY) * ease;
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;
      const resting = !hovering && Math.abs(rotateX) < 0.01 && Math.abs(rotateY) < 0.01 && Math.abs(currentX - 50) < 0.05 && Math.abs(currentY - 50) < 0.05;
      if (resting) { rotateX = 0; rotateY = 0; currentX = 50; currentY = 50; }
      element.style.transform = `perspective(1200px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
      element.style.setProperty('--home-media-mouse-x', `${currentX}%`);
      element.style.setProperty('--home-media-mouse-y', `${currentY}%`);
      if (!resting) frame = requestAnimationFrame(animate);
    };
    const kick = () => { if (!frame) frame = requestAnimationFrame(animate); };
    const onEnter = () => { hovering = true; kick(); };
    const onMove = (event) => {
      const rect = element.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      targetRotateY = (x * 2 - 1) * 3.5;
      targetRotateX = -(y * 2 - 1) * 3.5;
      targetX = x * 100;
      targetY = y * 100;
      kick();
    };
    const onLeave = () => { hovering = false; targetRotateX = 0; targetRotateY = 0; targetX = 50; targetY = 50; kick(); };
    element.addEventListener('mouseenter', onEnter);
    element.addEventListener('mousemove', onMove);
    element.addEventListener('mouseleave', onLeave);
    kick();
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener('mouseenter', onEnter);
      element.removeEventListener('mousemove', onMove);
      element.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  const chooseMedia = (event) => setMedia(event.target.files?.[0] || null);
  const removeMedia = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setMedia(null);
  };

  return <form className="home-media-publish animate__animated animate__fadeInUp" style={{ animationDelay: '760ms', animationFillMode: 'both' }} onSubmit={publish}>
    <div className="home-media-glow" aria-hidden="true" />
    <div className="home-media-mouse-light" aria-hidden="true" />
    <textarea className="home-media-composer-input" value={composer} onChange={(event) => setComposer(event.target.value)} placeholder="Share an idea, project, question or opportunity..." aria-label="Post text" />
    <div className="home-media-controls">
      <label className="home-media-picker" htmlFor="post-media-input">
        <input id="post-media-input" type="file" accept="image/*,video/*" onChange={chooseMedia} />
        <span className="home-media-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z" /></svg></span>
        <span className="home-media-text"><strong>MEDIA</strong><span>{media ? media.name : 'Add image or video'}</span></span>
      </label>
      {media && <div className="home-media-preview">
        {isVideo ? <video src={previewUrl} muted loop autoPlay playsInline /> : <img src={previewUrl} alt="Selected media preview" />}
        <button type="button" onClick={removeMedia} aria-label="Remove selected media">×</button>
      </div>}
      <button className="home-publish-btn" type="submit" disabled={!composer.trim() && !media}>
        <span>PUBLISH</span><span className="home-publish-arrow">→</span><span className="home-publish-shine" aria-hidden="true" />
      </button>
    </div>
    {error && <p className="post-error">{error}</p>}
  </form>;
}