import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase';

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
  const [posts, setPosts] = useState([]);
  const [composer, setComposer] = useState('');
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState('');

  const image = profile?.avatar_url || user?.user_metadata?.avatar_url || user?.user_metadata?.picture || '';
  const initial = (profile?.display_name?.[0] || profile?.username?.[0] || user?.email?.[0] || 'W').toUpperCase();
  const greeting = useMemo(() => profile?.display_name || profile?.username || 'WOLVEX', [profile]);

  const loadPosts = async () => {
    const { data, error } = await supabase
      .from('posts')
      .select('id, author_id, content, created_at, profiles!posts_author_id_fkey(username, display_name, avatar_url)')
      .order('created_at', { ascending: false })
      .limit(20);

    if (error) {
      setPostError(error.message);
      return;
    }

    setPosts(data || []);
  };

  useEffect(() => {
    loadPosts();
  }, []);

  const publishPost = async (event) => {
    event.preventDefault();
    const content = composer.trim();
    if (!content) return;

    setPosting(true);
    setPostError('');

    const { error } = await supabase.from('posts').insert({
      author_id: user.id,
      content,
    });

    if (error) {
      setPostError(error.message);
    } else {
      setComposer('');
      await loadPosts();
    }

    setPosting(false);
  };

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
            <button key={item.id} type="button" className={active === item.id ? 'active' : ''} onClick={() => setActive(item.id)}>
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              {item.id === 'notifications' && <span className="nav-badge">3</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-spacer" />

        <button className="sidebar-profile" type="button" onClick={() => setActive('profile')}>
          <div className="mini-avatar">{image ? <img src={image} alt="" /> : initial}</div>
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
                <p className="dashboard-kicker">HOME / 02</p>
                <h1>Good to see you, <em>{greeting}</em>.</h1>
                <p>Your WOLVEX feed is now connected to Supabase.</p>
              </div>
              <button type="button" className="create-post-button" onClick={() => document.getElementById('post-composer')?.focus()}>Create <span>＋</span></button>
            </div>

            <form className="composer-card" onSubmit={publishPost}>
              <div className="composer-top">
                <div className="feed-avatar">{image ? <img src={image} alt="" /> : initial}</div>
                <textarea
                  id="post-composer"
                  className="composer-input composer-textarea"
                  value={composer}
                  onChange={(event) => setComposer(event.target.value)}
                  maxLength={5000}
                  rows={3}
                  placeholder="Share an idea, project, question or opportunity…"
                />
              </div>
              <div className="composer-actions">
                <button type="button"><span>◫</span> Media</button>
                <button type="button"><span>✦</span> AI assist</button>
                <button type="button"><span>◈</span> Offer a service</button>
                <button type="submit" disabled={posting || !composer.trim()}><span>↗</span> {posting ? 'Publishing…' : 'Publish'}</button>
              </div>
              {postError && <p className="post-error">{postError}</p>}
            </form>

            <div className="feed-list">
              {posts.length === 0 ? (
                <article className="welcome-card">
                  <div className="welcome-accent" />
                  <div>
                    <p className="dashboard-kicker">WOLVEX FOUNDATION</p>
                    <h2>Your feed is ready.</h2>
                    <p>Publish the first post and begin building the WOLVEX network.</p>
                  </div>
                </article>
              ) : posts.map((post) => {
                const author = post.profiles || {};
                const postImage = author.avatar_url || '';
                const postInitial = (author.display_name?.[0] || author.username?.[0] || 'W').toUpperCase();
                return (
                  <article key={post.id} className="post-card">
                    <div className="post-header">
                      <div className="feed-avatar post-avatar">{postImage ? <img src={postImage} alt="" /> : postInitial}</div>
                      <div className="post-author">
                        <strong>{author.display_name || author.username || 'WOLVEX member'}</strong>
                        <span>@{author.username || 'member'} · {new Date(post.created_at).toLocaleString()}</span>
                      </div>
                    </div>
                    <p className="post-content">{post.content}</p>
                    <div className="post-actions">
                      <button type="button">♡ Like</button>
                      <button type="button">◌ Comment</button>
                      <button type="button">↗ Share</button>
                    </div>
                  </article>
                );
              })}
            </div>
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
