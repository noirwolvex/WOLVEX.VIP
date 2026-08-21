import React from 'react';

export default function ExplorePost({p,exploreMode=false,user,following,liked,comments,commenting,commentText,commentBusy,commentStatus,commentsLoading,onFollow,onLike,onToggleComment,onCommentTextChange,onSubmitComment}){
  const a=p.profiles||{};
  const av=a.avatar_url||'';
  const is=following.has(p.author_id);
  const isCommenting=commenting===p.id;
  const list=comments[p.id]||[];

  return <article className={`post-card ${exploreMode?'explore-post-card':''}`}>
    <div className="post-header">
      <div className="feed-avatar post-avatar">{av?<img src={av} alt=""/>:(a.display_name?.[0]||a.username?.[0]||'W').toUpperCase()}</div>
      <div className="post-author"><strong>{a.display_name||a.username||'WOLVEX member'}</strong><span>@{a.username||'member'} · {new Date(p.created_at).toLocaleString()}</span></div>
      {p.author_id!==user.id&&<button className={`follow-button ${is?'following':''}`} onClick={()=>onFollow(p.author_id)}>{is?'Following':'Follow'}</button>}
    </div>
    {p.content&&<p className="post-content">{p.content}</p>}
    {p.media_url&&(p.media_type==='video'?<video className="post-media" src={p.media_url} controls playsInline/>:<img className="post-media" src={p.media_url} alt="" loading="lazy"/>)}
    <div className="explore-interaction-row">
      <button type="button" className={`explore-interaction-button ${liked.has(p.id)?'liked':''}`} onClick={()=>onLike(p)} aria-pressed={liked.has(p.id)}>♡ <span>{p.like_count||0}</span></button>
      <button type="button" className={`explore-interaction-button ${isCommenting?'comment-open':''}`} onClick={()=>onToggleComment(p)} aria-expanded={isCommenting}>◌ <span>{p.comment_count||0}</span></button>
    </div>
    {isCommenting&&<div className="explore-comment-area">
      {commentsLoading===p.id?<div className="explore-comment-loading">Loading comments…</div>:list.length?<div className="explore-comment-list">{list.map(c=>{const ca=c.profiles||{};return <div className="explore-comment-item" key={c.id}><div className="explore-comment-avatar">{ca.avatar_url?<img src={ca.avatar_url} alt=""/>:(ca.display_name?.[0]||ca.username?.[0]||'W').toUpperCase()}</div><div><div className="explore-comment-item-head"><strong>{ca.display_name||ca.username||'WOLVEX member'}</strong><span>{new Date(c.created_at).toLocaleString()}</span></div><p>{c.content}</p></div></div>})}</div>:<div className="explore-comment-empty">No comments yet.</div>}
      <form className="explore-comment-box" onSubmit={e=>{e.preventDefault();onSubmitComment(p)}}><input value={commentText} onChange={e=>onCommentTextChange(e.target.value)} placeholder="Write a comment…" maxLength={500} autoFocus/><button type="submit" disabled={commentBusy||!commentText.trim()}>{commentBusy?'POSTING…':'COMMENT'}</button></form>
      {commentStatus&&<p className="explore-comment-status">{commentStatus}</p>}
    </div>}
  </article>
}
