import React, { useMemo, useState } from 'react';

const navItems = [
  { id: 'home', label: 'Home', icon: '⌂' },
  { id: 'explore', label: 'Explore', icon: '◈' },
  { id: 'messages', label: 'Messages', icon: '✉' },
  { id: 'notifications', label: 'Notifications', icon: '◌' },
  { id: 'services', label: 'Services', icon: '◆' },
  { id: 'learning', label: 'Learning', icon: '◇' },
];

export default function Dashboard({ user, profile, onLogout, loading }) {
  const [active, setActive] = useState('home');
  const image = profile?.avatar_url || user?.user_metadata?.avatar_url || user?.user_metadata?.picture || '';
  const initial = (profile?.display_name?.[0] || profile?.username?.[0] || user?.email?.[0] || 'W').toUpperCase();
  const greeting = useMemo(() => profile?.display_name || profile?.username || 'WOLVEX', [profile]);

  return (
    <main className="dashboard-shell">
      <aside className="dashboard-sidebar">
        <div className="dashboard-brand-row">
          <div className="dashboard-mark">W</div>
          <div>
            <strong>WOLVEX<span>.</span>VIP</strong>
            <small>PRIVATE BETA</small>
          </div>
        </div>

        <nav className="dashboard-nav" aria-label="Main navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={active === item.id ? 'active' : ''}
              onClick={() => setActive(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              {item.id === 'notifications' && <span className="nav-badge">3</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-spacer" />

        <button className="sidebar-profile" type="button" onClick={() => setActive('profile')}>
          <div className="mini-avatar">
            {image ? <img src={image} alt="" /> : initial}
          </div>
          <div className="sidebar-profile-text">
            <strong>{profile?.display_name || greeting}</strong>
            <span>@{profile?.username}</span>
          </div>
          <span className="profile-caret">⌄</span>
        </button>
        <button className="sidebar-signout" type="button" onClick={onLogout} disabled={loading}>
          {loading ? 'Signing out…' : 'Sign out'}
        </button>
      </aside>

      <section className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="mobile-brand">
            <div className="dashboard-mark">W</div>
            <strong>WOLVEX<span>.</span>VIP</strong>
          </div>
          <div className="dashboard-search">
            <span>⌕</span>
            <input aria-label="Search WOLVEX" placeholder="Search WOLVEX…" />
            <kbd>⌘ K</kbd>
          </div>
          <div className="dashboard-actions">
            <button type="button" aria-label="Notifications" className="icon-button">◌<span className="action-dot" /></button>
            <button type="button" aria-label="Messages" className="icon-button">✉</button>
          </div>
        </header>

        <div className="dashboard-content">
          <div className="dashboard-center">
            <div className="dashboard-heading">
              <div>
                <p className="dashboard-kicker">HOME / 01</p>
                <h1>Good to see you, <em>{greeting}</em>.</h1>
                <p>One identity. Every possibility. Your WOLVEX ecosystem starts here.</p>
              </div>
              <button type="button" className="create-post-button">Create <span>＋</span></button>
            </div>

            <div className="composer-card">
              <div className="composer-top">
                <div className="feed-avatar">{image ? <img src={image} alt="" /> : initial}</div>
                <button type="button" className="composer-input" onClick={() => setActive('create')}>
                  Share an idea, project, question or opportunity…
                </button>
              </div>
              <div className="composer-actions">
                <button type="button"><span>◫</span> Media</button>
                <button type="button"><span>✦</span> AI assist</button>
                <button type="button"><span>◈</span> Offer a service</button>
                <button type="button"><span>↗</span> Publish</button>
              </div>
            </div>

            <article className="welcome-card">
              <div className="welcome-accent" />
              <div>
                <p className="dashboard-kicker">WOLVEX FOUNDATION</p>
                <h2>This is your new digital home.</h2>
                <p>Your account is connected. Next we will turn this feed into a living network for creators, professionals, learners, developers and communities.</p>
              </div>
              <div className="welcome-tags">
                <span>Social</span><span>Work</span><span>Creator</span><span>Learning</span><span>AI</span>
              </div>
            </article>
          </div>

          <aside className="dashboard-rightbar">
            <div className="identity-card">
              <div className="identity-banner" />
              <div className="identity-body">
                <div className="identity-avatar">{image ? <img src={image} alt="Profile" /> : initial}</div>
                <h3>{profile?.display_name || greeting}</h3>
                <span>@{profile?.username}</span>
                {profile?.bio && <p>{profile.bio}</p>}
                <div className="identity-meta"><span>{user?.email}</span></div>
                <button type="button" className="profile-view-button" onClick={() => setActive('profile')}>View profile</button>
              </div>
            </div>

            <div className="side-card">
              <div className="side-card-head"><span>FOR YOU</span><button type="button">View all</button></div>
              <div className="suggestion"><div className="suggestion-avatar">A</div><div><strong>Discover creators</strong><span>Build your network</span></div><button type="button">+</button></div>
              <div className="suggestion"><div className="suggestion-avatar blue">F</div><div><strong>Freelance market</strong><span>Find your next opportunity</span></div><button type="button">+</button></div>
              <div className="suggestion"><div className="suggestion-avatar gold">L</div><div><strong>Start learning</strong><span>Level up your skills</span></div><button type="button">+</button></div>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
