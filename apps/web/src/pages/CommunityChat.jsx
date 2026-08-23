import React, { useState } from 'react';
import './community-chat-page.css';

function avatarMark(name = 'C') {
  return name.trim().charAt(0).toUpperCase() || 'C';
}

function Avatar({ community, large = false }) {
  return (
    <div className={large ? 'ccp-avatar ccp-avatar-large' : 'ccp-avatar'}>
      {community?.image ? <img src={community.image} alt="" /> : <span>{avatarMark(community?.name)}</span>}
    </div>
  );
}

export default function CommunityChat({ community, onBack }) {
  const [text, setText] = useState('');
  const [messages, setMessages] = useState([
    { id: 'welcome', author: 'WOLVEX', text: `Welcome to ${community.name}.`, system: true },
  ]);

  const send = (event) => {
    event.preventDefault();
    const value = text.trim();
    if (!value) return;
    setMessages((current) => [...current, { id: `${Date.now()}-${Math.random()}`, author: 'You', text: value }]);
    setText('');
  };

  return (
    <main className="ccp-page">
      <div className="ccp-topbar">
        <button type="button" className="ccp-back" onClick={onBack}>← Communities</button>
        <div className="ccp-community-title">
          <Avatar community={community} />
          <div><strong>{community.name}</strong><span>{community.members} member{community.members === 1 ? '' : 's'}</span></div>
        </div>
        <div className="ccp-top-actions"><button type="button" aria-label="Search">⌕</button><button type="button" aria-label="Options">•••</button></div>
      </div>

      <div className="ccp-layout">
        <aside className="ccp-channels">
          <div className="ccp-rail-logo">W</div>
          <div className="ccp-section-head"><span>CHANNELS</span><button type="button">＋</button></div>
          <button type="button" className="ccp-channel active"><span>#</span> general</button>
          <button type="button" className="ccp-channel muted"><span>＋</span> Add channel</button>
          <div className="ccp-channel-bottom">
            <span>{community.members} MEMBER{community.members === 1 ? '' : 'S'}</span>
            <span className="ccp-online"><i /> ONLINE</span>
          </div>
        </aside>

        <section className="ccp-chat">
          <div className="ccp-chat-head"><span className="ccp-hash">#</span><strong>general</strong><span className="ccp-topic">Community conversation</span></div>
          <div className="ccp-messages">
            <div className="ccp-welcome">
              <Avatar community={community} large />
              <div>
                <div className="ccp-kicker">WELCOME TO</div>
                <h1>{community.name}</h1>
                <p>{community.description}</p>
              </div>
            </div>
            {messages.map((message) => (
              <article key={message.id} className={message.system ? 'ccp-message system' : 'ccp-message'}>
                <div className="ccp-message-avatar">{message.author === 'You' ? 'Y' : 'W'}</div>
                <div className="ccp-message-body"><div className="ccp-message-meta"><strong>{message.author}</strong><time>now</time></div><p>{message.text}</p></div>
              </article>
            ))}
          </div>
          <form className="ccp-composer" onSubmit={send}>
            <button type="button" aria-label="Add">＋</button>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message #general" maxLength={2000} />
            <button type="submit" aria-label="Send">↗</button>
          </form>
        </section>

        <aside className="ccp-members">
          <div className="ccp-members-head"><span>MEMBERS</span><strong>{community.members}</strong></div>
          <div className="ccp-member-group"><div className="ccp-member-group-title">ONLINE — 1</div><div className="ccp-member"><span className="ccp-status" /><div><strong>You</strong><small>@creator</small></div></div></div>
        </aside>
      </div>
    </main>
  );
}
