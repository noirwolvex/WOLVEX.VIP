import React, { useMemo, useState } from 'react';
import '../community-page.css';

const starter = [
  {
    id: 'wolvex-lounge',
    name: 'WOLVEX LOUNGE',
    description: 'A place for ideas, creators, builders and conversations that move.',
    image: '',
    members: 128,
    accent: 'W',
  },
];

function CommunityMark({ community }) {
  return community.image ? <img src={community.image} alt="" /> : <span>{community.accent || community.name?.[0] || 'C'}</span>;
}

export default function Community({ communities = [], setCommunities, onBack }) {
  const [selectedId, setSelectedId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [message, setMessage] = useState('');
  const list = useMemo(() => (communities.length ? communities : starter), [communities]);
  const selected = list.find((item) => item.id === selectedId) || null;

  const createCommunity = (event) => {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;
    const next = {
      id: `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'community'}-${Date.now()}`,
      name: cleanName,
      description: description.trim() || 'A new WOLVEX community.',
      image,
      members: 1,
      accent: cleanName[0].toUpperCase(),
    };
    setCommunities?.((current) => [...(current || []), next]);
    setName(''); setDescription(''); setImage(''); setCreating(false); setMessage('Community created.'); setSelectedId(next.id);
  };

  if (selected) {
    return <section className="community-page community-chat-page">
      <div className="community-chat-topbar">
        <button type="button" className="community-back" onClick={() => setSelectedId(null)}>← Communities</button>
        <div className="community-chat-title"><div className="community-mini-avatar"><CommunityMark community={selected} /></div><div><strong>{selected.name}</strong><span>{selected.members} members</span></div></div>
        <button type="button" className="community-more" aria-label="Community options">•••</button>
      </div>
      <div className="community-chat-layout">
        <aside className="community-chat-sidebar">
          <p className="community-sidebar-label">COMMUNITY</p>
          <div className="community-channel active"><span>#</span><strong>general</strong></div>
          <div className="community-channel"><span>+</span><span>add channel</span></div>
          <div className="community-sidebar-foot"><span>MEMBERS</span><strong>{selected.members}</strong></div>
        </aside>
        <main className="community-chat-main">
          <div className="community-chat-welcome">
            <div className="community-chat-mark"><CommunityMark community={selected} /></div>
            <p className="community-kicker">WELCOME TO THE COMMUNITY</p>
            <h1>{selected.name}</h1><p>{selected.description}</p>
            <div className="community-chat-divider" /><span>Everything starts here.</span>
          </div>
          <div className="community-chat-composer">
            <button type="button">＋</button>
            <input placeholder="Message #general" onKeyDown={(event) => { if (event.key === 'Enter' && event.currentTarget.value.trim()) { setMessage('Message UI ready — storage will be connected later.'); event.currentTarget.value = ''; } }} />
            <button type="button" onClick={() => setMessage('Message UI ready — storage will be connected later.')}>↗</button>
          </div>
          {message && <p className="community-demo-message">{message}</p>}
        </main>
        <aside className="community-members-panel"><p>ONLINE — {selected.members}</p><div className="member-line"><span className="member-dot" /><div><strong>You</strong><small>@creator</small></div></div></aside>
      </div>
    </section>;
  }

  return <section className="community-page">
    <header className="community-hero">
      <div><button type="button" className="community-back" onClick={onBack}>← NOIR WOLVEX</button><p className="community-kicker">NOIR / COMMUNITY</p><h1>Build your <em>space.</em></h1><p>Create a community for conversations, projects, creators, friends or anything worth gathering around.</p></div>
      <button type="button" className="community-create-hero" onClick={() => setCreating(true)}><span>＋</span> CREATE COMMUNITY</button>
    </header>
    {creating && <div className="community-create-stage"><div className="community-create-card">
      <div className="community-create-head"><div><p className="community-kicker">NEW COMMUNITY</p><h2>Give it an identity.</h2></div><button type="button" onClick={() => setCreating(false)}>×</button></div>
      <form onSubmit={createCommunity}>
        <label><span>Community name</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. WOLVEX CREATORS" autoFocus required /></label>
        <label><span>Description <small>optional</small></span><textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What is this community about?" maxLength={180} rows={4} /></label>
        <label><span>Community image <small>optional</small></span><input value={image} onChange={(event) => setImage(event.target.value)} placeholder="Paste an image URL for now" /></label>
        <div className="community-create-preview"><div className="community-preview-avatar"><CommunityMark community={{ name: name || 'C', image }} /></div><div><span>PREVIEW</span><strong>{name || 'Your community'}</strong><p>{description || 'Your community description will appear here.'}</p></div></div>
        <div className="community-create-actions"><button type="button" onClick={() => setCreating(false)}>Cancel</button><button type="submit">Create community <span>↗</span></button></div>
      </form>
    </div></div>}
    <div className="community-grid">
      <button type="button" className="community-create-card" onClick={() => setCreating(true)}><div className="community-create-icon">＋</div><div><span>START SOMETHING</span><strong>CREATE COMMUNITY</strong><p>Build a private space and invite your people.</p></div><i>↗</i></button>
      {list.map((community) => <button type="button" className="community-card" key={community.id} onClick={() => setSelectedId(community.id)}><div className="community-card-glow"/><div className="community-card-top"><span>COMMUNITY</span><i>↗</i></div><div className="community-card-avatar"><CommunityMark community={community} /></div><div className="community-card-body"><h2>{community.name}</h2><p>{community.description}</p></div><div className="community-card-footer"><span>{community.members} members</span><span>ENTER SPACE</span></div></button>)}
    </div>
  </section>;
}
