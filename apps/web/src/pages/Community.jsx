import React, { useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import '../community-space.css';

function markFromName(name = 'C') { return name.trim().charAt(0).toUpperCase() || 'C'; }
function CommunityAvatar({ community, large = false }) {
  return <div className={large ? 'community-avatar community-avatar-large' : 'community-avatar'}>{community?.image ? <img src={community.image} alt="" /> : <span>{markFromName(community?.name)}</span>}</div>;
}

function CreateCommunity({ user, onCreate, onCancel }) {
  const inputRef = useRef(null);
  const [name, setName] = useState(''); const [description, setDescription] = useState(''); const [image, setImage] = useState(''); const [error, setError] = useState('');
  const readImage = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Please choose an image file.'); return; }
    if (file.size > 5 * 1024 * 1024) { setError('Community image must be 5MB or smaller.'); return; }
    const reader = new FileReader(); reader.onload = () => { setImage(String(reader.result || '')); setError(''); }; reader.readAsDataURL(file);
  };
  const submit = async (event) => {
    event.preventDefault(); const cleanName = name.trim();
    if (cleanName.length < 2) { setError('Give your community a name.'); return; }
    if (!user?.id) { setError('Your session is not ready. Please sign in again.'); return; }
    setError('');
    const slugBase = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'community';
    const payload = { owner_id: user.id, slug: `${slugBase}-${crypto.randomUUID().slice(0, 8)}`, name: cleanName, description: description.trim() || 'A new community inside WOLVEX.', image: image || null, members: 1, channels: ['general'] };
    const { data, error: saveError } = await supabase.from('communities').insert(payload).select('id, slug, name, description, image, members, channels, created_at').single();
    if (saveError) { console.error('[WOLVEX] Unable to create community:', saveError); setError(saveError.message || 'Unable to create the community.'); return; }
    onCreate({ id: data.id, slug: data.slug, name: data.name, description: data.description, image: data.image || '', members: data.members || 1, channels: Array.isArray(data.channels) ? data.channels : ['general'], createdAt: data.created_at });
  };
  return <section className="community-create-screen">
    <div className="community-page-aurora" aria-hidden="true" />
    <div className="community-page-head"><div><button type="button" className="community-back-button" onClick={onCancel}>← Communities</button><p className="community-kicker">NOIR / COMMUNITY</p><h1>Build your <em>space.</em></h1><p>Create a place for your people, your ideas, and the conversations you want to keep close.</p></div><div className="community-step community-step-animated">01 <span>/</span> CREATE</div></div>
    <div className="community-create-layout">
      <div className="community-form-panel"><div className="community-panel-label">NEW COMMUNITY</div><h2>Give it an identity.</h2><p className="community-panel-copy">Start with the essentials. You can shape the rest of the community later.</p>
        <form onSubmit={submit}><label><span>Community name</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. WOLVEX CREATORS" autoFocus maxLength={60} /></label><label><span>Description <small>optional</small></span><textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is this community about?" rows={5} maxLength={220} /></label><label><span>Community image <small>optional</small></span><div className="community-upload-row"><input ref={inputRef} className="community-file-input" type="file" accept="image/*" onChange={(e) => readImage(e.target.files?.[0])} /><button type="button" className="community-upload" onClick={() => inputRef.current?.click()}>{image ? 'Change image' : 'Choose image'}</button>{image && <button type="button" className="community-upload-clear" onClick={() => setImage('')}>Remove</button>}</div></label>{error && <p className="community-error">{error}</p>}<button className="community-primary-action" type="submit">Create community <span className="community-btn-sweep" aria-hidden="true" /><span>↗</span></button></form>
      </div>
      <div className="community-layout-divider" aria-hidden="true" />
      <div className="community-create-preview"><div className="community-preview-label"><span className="community-live-dot" />LIVE PREVIEW</div><div className="community-preview-card community-preview-floating"><div className="community-preview-glow" /><div className="community-card-top"><span>COMMUNITY</span><span>PRIVATE SPACE</span></div><CommunityAvatar community={{ name: name || 'Community', image }} large /><div className="community-preview-copy"><h3>{name || 'Your community'}</h3><p>{description || 'Your community description will appear here.'}</p></div><div className="community-preview-meta"><span>1 member</span><span># general</span></div></div></div>
    </div>
  </section>;
}

function openCommunityChat(community) {
  window.__WOLVEX_ACTIVE_COMMUNITY__ = community;
  try { sessionStorage.setItem('wolvex:active-community', JSON.stringify(community)); } catch { /* in-memory handoff remains available */ }
  window.location.hash = `#/community/${encodeURIComponent(community.id)}`;
}

export default function Community({ user, communities, setCommunities, onBack }) {
  const [mode, setMode] = useState('list');
  if (mode === 'create') return <CreateCommunity user={user} onCancel={() => setMode('list')} onCreate={(community) => { setCommunities((current) => [...current, community]); openCommunityChat(community); }} />;
  return <section className="community-space-page">
    <div className="community-page-aurora" aria-hidden="true" />
    <header className="community-page-head"><div><button type="button" className="community-back-button" onClick={onBack}>← NOIR WOLVEX</button><p className="community-kicker">NOIR / COMMUNITY</p><h1>Your <em>communities.</em></h1><p>Build a new space or step back into a community you already created.</p></div><button type="button" className="community-head-create" onClick={() => setMode('create')}>＋ CREATE COMMUNITY</button></header>
    <div className="community-list-grid"><button type="button" className="community-create-card" onClick={() => setMode('create')}><span className="community-create-card-icon">＋</span><span className="community-create-card-copy"><small>START SOMETHING</small><strong>Create a community</strong><span>Give your people a place to gather.</span></span><span className="community-create-card-arrow">↗</span></button>
      {communities.map((community, index) => <button type="button" className="community-list-card" key={community.id} onClick={() => openCommunityChat(community)} style={{ animationDelay: `${index * 0.08}s` }}>
        <span className="community-card-sheen" aria-hidden="true" />
        <span className="community-card-particles" aria-hidden="true"><span /><span /><span /></span>
        <span className="community-card-glow" /><span className="community-card-top"><span>COMMUNITY</span><span>ENTER SPACE ↗</span></span><span className="community-avatar-ring"><CommunityAvatar community={community} large /></span><span className="community-list-card-body"><strong>{community.name}</strong><span>{community.description}</span></span><span className="community-list-card-meta"><span>{community.members} member{community.members === 1 ? '' : 's'}</span><span># general</span></span></button>)}
    </div>
    <footer className="community-page-foot">
      <span>NOIR</span>
      <span className="community-foot-line" />
      <span>WOLVEX · COMMUNITY</span>
    </footer>
  </section>;
}
