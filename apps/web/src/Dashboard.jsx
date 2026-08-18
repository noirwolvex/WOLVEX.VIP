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

const selectFields = 'id, author_id, content, media_url, media_type, created_at, like_count, comment_count, share_count, profiles!posts_author_id_fkey(username, display_name, avatar_url)';

export default function Dashboard({ user, profile, onLogout, loading }) {
  const [active, setActive] = useState('home');
  const [posts, setPosts] = useState([]);
  const [explorePosts, setExplorePosts] = useState([]);
  const [exploreVideos, setExploreVideos] = useState([]);
  const [composer, setComposer] = useState('');
  const [mediaFile, setMediaFile] = useState(null);
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState('');
  const [liked, setLiked] = useState(new Set());
  const [commentsOpen, setCommentsOpen] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [commentPosting, setCommentPosting] = useState(false);

  const image = profile?.avatar_url || user?.user_metadata?.avatar_url || user?.user_metadata?.picture || '';
  const initial = (profile?.display_name?.[0] || profile?.username?.[0] || user?.email?.[0] || 'W').toUpperCase();
  const greeting = useMemo(() => profile?.display_name || profile?.username || 'WOLVEX', [profile]);

  const loadPosts = async () => {
    const { data, error } = await supabase.from('posts').select(selectFields).order('created_at', { ascending: false }).limit(30);
    if (error) return setPostError(error.message);
    setPosts(data || []);
    const ids = (data || []).map((p) => p.id);
    if (ids.length) {
      const { data: mine } = await supabase.from('post_likes').select('post_id').eq('user_id', user.id).in('post_id', ids);
      setLiked(new Set((mine || []).map((row) => row.post_id)));
    }
  };

  const loadExplore = async () => {
    const base = supabase.from('posts').select(selectFields).order('like_count', { ascending: false }).order('comment_count', { ascending: false }).order('share_count', { ascending: false });
    const [{ data: textPosts, error: postError }, { data: videos, error: videoError }] = await Promise.all([
      base.is('media_type', null).limit(30),
      supabase.from('posts').select(selectFields).eq('media_type', 'video').order('like_count', { ascending: false }).order('comment_count', { ascending: false }).order('share_count', { ascending: false }).limit(40),
    ]);
    if (postError || videoError) setPostError((postError || videoError).message);
    setExplorePosts(textPosts || []);
    setExploreVideos(videos || []);
  };

  useEffect(() => { loadPosts(); loadExplore(); }, []);

  const publishPost = async (event) => {
    event.preventDefault();
    const content = composer.trim();
    if (!content && !mediaFile) return;
    setPosting(true); setPostError('');
    try {
      let media_url = null; let media_type = null;
      if (mediaFile) {
        const isVideo = mediaFile.type.startsWith('video/');
        media_type = isVideo ? 'video' : 'image';
        const ext = mediaFile.name.split('.').pop() || (isVideo ? 'mp4' : 'jpg');
        const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from('post-media').upload(path, mediaFile, { contentType: mediaFile.type, upsert: false });
        if (uploadError) throw uploadError;
        const { data: publicUrl } = supabase.storage.from('post-media').getPublicUrl(path);
        media_url = publicUrl.publicUrl;
      }
      const { error } = await supabase.from('posts').insert({ author_id: user.id, content: content || ' ', media_url, media_type });
      if (error) throw error;
      setComposer(''); setMediaFile(null);
      const input = document.getElementById('post-media-input'); if (input) input.value = '';
      await Promise.all([loadPosts(), loadExplore()]);
    } catch (error) {
      setPostError(error instanceof Error ? error.message : 'Unable to publish this post.');
    } finally { setPosting(false); }
  };

  const toggleLike = async (post) => {
    const hasLiked = liked.has(post.id);
    const next = new Set(liked); if (hasLiked) next.delete(post.id); else next.add(post.id); setLiked(next);
    const result = hasLiked
      ? await supabase.from('post_likes').delete().eq('post_id', post.id).eq('user_id', user.id)
      : await supabase.from('post_likes').insert({ post_id: post.id, user_id: user.id });
    if (result.error) setLiked(liked); else { await loadPosts(); await loadExplore(); }
  };

  const openComments = async (postId) => {
    setCommentsOpen(postId);
    const { data, error } = await supabase.from('post_comments').select('id, content, created_at, author_id, profiles!post_comments_author_id_fkey(username, display_name, avatar_url)').eq('post_id', postId).order('created_at', { ascending: true });
    if (error) return setPostError(error.message);
    setComments(data || []);
  };

  const addComment = async (event) => {
    event.preventDefault();
    const content = commentText.trim(); if (!content || !commentsOpen) return;
    setCommentPosting(true);
    const { error } = await supabase.from('post_comments').insert({ post_id: commentsOpen, author_id: user.id, content });
    if (error) setPostError(error.message); else { setCommentText(''); await openComments(commentsOpen); await loadPosts(); await loadExplore(); }
    setCommentPosting(false);
  };

  const sharePost = async (post) => {
    const url = `${window.location.origin}/?post=${post.id}`;
    try { await navigator.clipboard.writeText(url); } catch {}
    await supabase.from('posts').update({ share_count: (post.share_count || 0) + 1 }).eq('id', post.id).eq('author_id', post.author_id);
    await Promise.all([loadPosts(), loadExplore()]);
  };

  const Media = ({ post }) => post.media_url ? (post.media_type === 'video' ? <video className="post-media" src={post.media_url} controls playsInline preload="metadata" /> : <img className="post-media" src={post.media_url} alt="Post media" loading="lazy" />) : null;

  const PostCard = ({ post }) => {
    const author = post.profiles || {};
    const postImage = author.avatar_url || '';
    const postInitial = (author.display_name?.[0] || author.username?.[0] || 'W').toUpperCase();
    return <article className="post-card">
      <div className="post-header"><div className="feed-avatar post-avatar">{postImage ? <img src={postImage} alt="" /> : postInitial}</div><div className="post-author"><strong>{author.display_name || author.username || 'WOLVEX member'}</strong><span>@{author.username || 'member'} · {new Date(post.created_at).toLocaleString()}</span></div></div>
      {post.content?.trim() && <p className="post-content">{post.content}</p>}
      <Media post={post} />
      <div className="post-actions"><button type="button" className={liked.has(post.id) ? 'active-like' : ''} onClick={() => toggleLike(post)}>♡ {post.like_count || 0}</button><button type="button" onClick={() => openComments(post.id)}>◌ {post.comment_count || 0}</button><button type="button" onClick={() => sharePost(post)}>↗ {post.share_count || 0}</button></div>
      {commentsOpen === post.id && <div className="comments-panel"><div className="comments-list">{comments.map((comment) => <div className="comment-row" key={comment.id}><div className="comment-avatar">{(comment.profiles?.display_name?.[0] || comment.profiles?.username?.[0] || 'W').toUpperCase()}</div><div><strong>{comment.profiles?.display_name || comment.profiles?.username || 'WOLVEX member'}</strong><p>{comment.content}</p></div></div>)}</div><form className="comment-form" onSubmit={addComment}><input value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Write a comment…" maxLength={2000} /><button type="submit" disabled={commentPosting || !commentText.trim()}>{commentPosting ? '…' : 'Send'}</button></form></div>}
    </article>;
  };

  const renderHome = () => <>
    <div className="dashboard-heading"><div><p className="dashboard-kicker">HOME / 03</p><h1>Good to see you, <em>{greeting}</em>.</h1><p>Post text, images and video. Your WOLVEX feed is live.</p></div><button type="button" className="create-post-button" onClick={() => document.getElementById('post-composer')?.focus()}>Create <span>＋</span></button></div>
    <form className="composer-card" onSubmit={publishPost}><div className="composer-top"><div className="feed-avatar">{image ? <img src={image} alt="" /> : initial}</div><textarea id="post-composer" className="composer-input composer-textarea" value={composer} onChange={(e) => setComposer(e.target.value)} maxLength={5000} rows={3} placeholder="Share an idea, project, question or opportunity…" /></div>
      {mediaFile && <div className="selected-media"><span>{mediaFile.type.startsWith('video/') ? 'VIDEO' : 'IMAGE'} · {mediaFile.name}</span><button type="button" onClick={() => setMediaFile(null)}>Remove</button></div>}
      <div className="composer-actions"><label className="composer-media-button" htmlFor="post-media-input"><span>◫</span> Media</label><input id="post-media-input" hidden type="file" accept="image/*,video/*" onChange={(e) => setMediaFile(e.target.files?.[0] || null)} /><button type="button"><span>✦</span> AI assist</button><button type="button"><span>◈</span> Offer a service</button><button type="submit" disabled={posting || (!composer.trim() && !mediaFile)}><span>↗</span> {posting ? 'Publishing…' : 'Publish'}</button></div>{postError && <p className="post-error">{postError}</p>}</form>
    <div className="feed-list">{posts.length ? posts.map((post) => <PostCard key={post.id} post={post} />) : <article className="welcome-card"><div className="welcome-accent" /><div><p className="dashboard-kicker">WOLVEX FOUNDATION</p><h2>Your feed is ready.</h2><p>Publish the first post and begin building the WOLVEX network.</p></div></article>}</div>
  </>;

  const renderExplore = () => <>
    <div className="dashboard-heading"><div><p className="dashboard-kicker">EXPLORE / TRENDING</p><h1>What the world is <em>engaging</em> with.</h1><p>Ranked by interaction: likes, comments and shares.</p></div></div>
    <section className="explore-section"><div className="explore-section-head"><h2>Top 30 posts</h2><span>Most interacted</span></div><div className="explore-post-grid">{explorePosts.map((post) => <PostCard key={post.id} post={post} />)}</div></section>
    <section className="explore-section"><div className="explore-section-head"><h2>Top 40 videos</h2><span>Most interacted</span></div><div className="explore-video-grid">{exploreVideos.map((post) => <PostCard key={post.id} post={post} />)}</div></section>
  </>;

  return <main className="dashboard-shell">
    <aside className="dashboard-sidebar"><div className="dashboard-brand-row"><div className="dashboard-mark">W</div><div><strong>WOLVEX<span>.</span>VIP</strong><small>PRIVATE BETA</small></div></div><nav className="dashboard-nav" aria-label="Main navigation">{navItems.map((item) => <button key={item.id} type="button" className={active === item.id ? 'active' : ''} onClick={() => setActive(item.id)}><span className="nav-icon">{item.icon}</span><span>{item.label}</span>{item.id === 'notifications' && <span className="nav-badge">3</span>}</button>)}</nav><div className="sidebar-spacer" /><button className="sidebar-profile" type="button"><div className="mini-avatar">{image ? <img src={image} alt="" /> : initial}</div><div className="sidebar-profile-text"><strong>{profile?.display_name || greeting}</strong><span>@{profile?.username}</span></div></button><button className="sidebar-signout" type="button" onClick={onLogout} disabled={loading}>{loading ? 'Signing out…' : 'Sign out'}</button></aside>
    <section className="dashboard-main"><header className="dashboard-topbar"><div className="mobile-brand"><div className="dashboard-mark">W</div><strong>WOLVEX<span>.</span>VIP</strong></div><div className="dashboard-search"><span>⌕</span><input aria-label="Search WOLVEX" placeholder="Search WOLVEX…" /><kbd>⌘ K</kbd></div><div className="dashboard-actions"><button type="button" aria-label="Notifications" className="icon-button">◌<span className="action-dot" /></button><button type="button" aria-label="Messages" className="icon-button">✉</button></div></header><div className="dashboard-content"><div className="dashboard-center">{active === 'explore' ? renderExplore() : renderHome()}</div><aside className="dashboard-rightbar"><div className="identity-card"><div className="identity-banner" /><div className="identity-body"><div className="identity-avatar">{image ? <img src={image} alt="Profile" /> : initial}</div><h3>{profile?.display_name || greeting}</h3><span>@{profile?.username}</span>{profile?.bio && <p>{profile.bio}</p>}<div className="identity-meta"><span>{user?.email}</span></div><button type="button" className="profile-view-button">View profile</button></div></div><div className="side-card"><div className="side-card-head"><span>FOR YOU</span><button type="button">View all</button></div><div className="suggestion"><div className="suggestion-avatar">A</div><div><strong>Discover creators</strong><span>Build your network</span></div><button type="button">+</button></div><div className="suggestion"><div className="suggestion-avatar blue">F</div><div><strong>Freelance market</strong><span>Find your next opportunity</span></div><button type="button">+</button></div><div className="suggestion"><div className="suggestion-avatar gold">L</div><div><strong>Start learning</strong><span>Level up your skills</span></div><button type="button">+</button></div></div></aside></div></section>
  </main>;
}
