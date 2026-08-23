import React, { useMemo, useRef, useState } from 'react';
import '../community-space.css';

function markFromName(name = 'C') {
  return name.trim().charAt(0).toUpperCase() || 'C';
}

function CommunityAvatar({ community, large = false }) {
  return (
    <div className={large ? 'community-avatar community-avatar-large' : 'community-avatar'}>
      {community?.image ? <img src={community.image} alt="" /> : <span>{markFromName(community?.name)}</span>}
    </div>
  );
}

function CreateCommunity({ onCreate, onCancel }) {
  const inputRef = useRef(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [error, setError] = useState('');

  const readImage = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Community image must be 5MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImage(String(reader.result || ''));
      setError('');
    };
    reader.readAsDataURL(file);
  };

  const submit = (event) => {
    event.preventDefault();
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setError('Give your community a name.');
      return;
    }
    onCreate({
      id: `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'community'}-${Date.now()}`,
      name: cleanName,
      description: description.trim() || 'A new community inside WOLVEX.',
      image,
      members: 1,
      channels: ['general'],
      createdAt: new Date().toISOString(),
    });
  };

  return (
    <section className="community-create-screen">
      <div className="community-page-head">
        <div>
          <button type="button" className="community-back-button" onClick={onCancel}>← Communities</button>
          <p className="community-kicker">NOIR / COMMUNITY</p>
          <h1>Build your <em>space.</em></h1>
          <p>Create a place for your people, your ideas, and the conversations you want to keep close.</p>
        </div>
        <div className="community-step">01 <span>/</span> CREATE</div>
      </div>

      <div className="community-create-layout">
        <div className="community-form-panel">
          <div className="community-panel-label">NEW COMMUNITY</div>
          <h2>Give it an identity.</h2>
          <p className="community-panel-copy">Start with the essentials. You can shape the rest of the community later.</p>

          <form onSubmit={submit}>
            <label>
              <span>Community name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. WOLVEX CREATORS" autoFocus maxLength={60} />
            </label>
            <label>
              <span>Description <small>optional</small></span>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is this community about?" rows={5} maxLength={220} />
            </label>
            <label>
              <span>Community image <small>optional</small></span>
              <div className="community-upload-row">
                <input ref={inputRef} className="community-file-input" type="file" accept="image/*" onChange={(e) => readImage(e.target.files?.[0])} />
                <button type="button" className="community-upload" onClick={() => inputRef.current?.click()}>
                  {image ? 'Change image' : 'Choose image'}
                </button>
                {image && <button type="button" className="community-upload-clear" onClick={() => setImage('')}>Remove</button>}
              </div>
            </label>
            {error && <p className="community-error">{error}</p>}
            <button className="community-primary-action" type="submit">Create community <span>↗</span></button>
          </form>
        </div>

        <div className="community-create-preview">
          <div className="community-preview-label">LIVE PREVIEW</div>
          <div className="community-preview-card">
            <div className="community-preview-glow" />
            <div className="community-card-top"><span>COMMUNITY</span><span>PRIVATE SPACE</span></div>
            <CommunityAvatar community={{ name: name || 'Community', image }} large />
            <div className="community-preview-copy">
              <h3>{name || 'Your community'}</h3>
              <p>{description || 'Your community description will appear here.'}</p>
            </div>
            <div className="community-preview-meta"><span>1 member</span><span># general</span></div>
          </div>
        </div>
      </div>
    </section>
  );
}

function CommunityChat({ community, onBack }) {
  const [messages, setMessages] = useState([
    { id: 'welcome', author: 'WOLVEX', text: `Welcome to ${community.name}.`, system: true },
  ]);
  const [text, setText] = useState('');

  const send = (event) => {
    event.preventDefault();
    const value = text.trim();
    if (!value) return;
    setMessages((current) => [...current, { id: `${Date.now()}-${Math.random()}`, author: 'You', text: value }]);
    setText('');
  };

  return (
    <section className="community-chat-page">
      <header className="community-chat-topbar">
        <button type="button" className="community-back-button" onClick={onBack}>← Communities</button>
        <div className="community-chat-identity">
          <CommunityAvatar community={community} />
          <div><strong>{community.name}</strong><span>{community.members} member{community.members === 1 ? '' : 's'}</span></div>
        </div>
        <button type="button" className="community-chat-more" aria-label="Community options">•••</button>
      </header>

      <div className="community-chat-grid">
        <aside className="community-channel-sidebar">
          <div className="community-sidebar-heading"><span>COMMUNITY</span><b>+</b></div>
          <button type="button" className="community-channel active"><span>#</span> general</button>
          <button type="button" className="community-channel muted"><span>+</span> Add channel</button>
          <div className="community-sidebar-bottom"><span>MEMBERS</span><strong>{community.members}</strong></div>
        </aside>

        <main className="community-chat-main">
          <div className="community-chat-messages">
            <div className="community-chat-welcome">
              <CommunityAvatar community={community} large />
              <p className="community-kicker">WELCOME TO THE COMMUNITY</p>
              <h1>{community.name}</h1>
              <p>{community.description}</p>
              <div className="community-chat-divider" />
              <span>Everything starts here.</span>
            </div>
            {messages.map((message) => (
              <article key={message.id} className={message.system ? 'community-message community-message-system' : 'community-message'}>
                <div className="community-message-avatar">{message.author === 'You' ? 'Y' : 'W'}</div>
                <div><strong>{message.author}</strong><p>{message.text}</p></div>
              </article>
            ))}
          </div>
          <form className="community-message-composer" onSubmit={send}>
            <button type="button" aria-label="Add attachment">＋</button>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`Message #general`} maxLength={2000} />
            <button type="submit" aria-label="Send message">↗</button>
          </form>
        </main>

        <aside className="community-members-panel">
          <p>MEMBERS</p>
          <div className="community-member-row"><span className="community-online-dot" /><div><strong>You</strong><small>@creator · Online</small></div></div>
        </aside>
      </div>
    </section>
  );
}

export default function Community({ communities, setCommunities, onBack }) {
  const [mode, setMode] = useState('list');
  const [selectedId, setSelectedId] = useState(null);
  const selected = useMemo(() => communities.find((community) => community.id === selectedId) || null, [communities, selectedId]);

  if (selected) {
    return <CommunityChat community={selected} onBack={() => setSelectedId(null)} />;
  }

  if (mode === 'create') {
    return <CreateCommunity onCancel={() => setMode('list')} onCreate={(community) => { setCommunities((current) => [...current, community]); setSelectedId(community.id); setMode('list'); }} />;
  }

  return (
    <section className="community-space-page">
      <header className="community-page-head">
        <div>
          <button type="button" className="community-back-button" onClick={onBack}>← NOIR WOLVEX</button>
          <p className="community-kicker">NOIR / COMMUNITY</p>
          <h1>Your <em>communities.</em></h1>
          <p>Build a new space or step back into a community you already created.</p>
        </div>
        <button type="button" className="community-head-create" onClick={() => setMode('create')}>＋ CREATE COMMUNITY</button>
      </header>

      <div className="community-list-grid">
        <button type="button" className="community-create-card" onClick={() => setMode('create')}>
          <span className="community-create-card-icon">＋</span>
          <span className="community-create-card-copy"><small>START SOMETHING</small><strong>Create a community</strong><span>Give your people a place to gather.</span></span>
          <span className="community-create-card-arrow">↗</span>
        </button>

        {communities.map((community) => (
          <button type="button" className="community-list-card" key={community.id} onClick={() => setSelectedId(community.id)}>
            <span className="community-card-glow" />
            <span className="community-card-top"><span>COMMUNITY</span><span>ENTER SPACE ↗</span></span>
            <CommunityAvatar community={community} large />
            <span className="community-list-card-body"><strong>{community.name}</strong><span>{community.description}</span></span>
            <span className="community-list-card-meta"><span>{community.members} member{community.members === 1 ? '' : 's'}</span><span># general</span></span>
          </button>
        ))}
      </div>
    </section>
  );
}
