import React from 'react';
import { ago, compact } from '../lib/format';

const HeartIcon = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><path d="M12 20.4 4.9 13.4a4.5 4.5 0 0 1 6.3-6.4l.8.8.8-.8a4.5 4.5 0 0 1 6.3 6.4Z"/></svg>;
const TalkIcon = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><path d="M20.5 12.3c0 3.6-3.8 6.6-8.5 6.6-1 0-2-.1-2.9-.4L4.5 20.5l1.4-3.6c-1.5-1.2-2.4-2.8-2.4-4.6 0-3.6 3.8-6.6 8.5-6.6s8.5 3 8.5 6.6Z"/></svg>;
const ShareIcon = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><path d="M14 4.5 20.5 11 14 17.5V13.2h-3A7.5 7.5 0 0 0 3.8 19a11 11 0 0 1 7.4-11H14Z"/></svg>;
const PlayIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 6.5 18 12l-9.5 5.5Z"/></svg>;

function ProfileLink({ username, children, className = '' }) {
  if (!username) return children;
  return <a href={`#/profile/${encodeURIComponent(username)}`} className={`wolvex-profile-link ${className}`} style={{ color: 'inherit', textDecoration: 'none', cursor: 'pointer' }}>{children}</a>;
}

export default function ExplorePost({p,exploreMode=false,rank=0,heat=0,variant='post',index=0,spotlight=false,user,following,liked,comments,commenting,commentText,commentBusy,commentStatus,commentsLoading,onFollow,onLike,onToggleComment,onCommentTextChange,onSubmitComment,homeAnimation=false}){
  const a=p.profiles||{};
  const av=a.avatar_url||'';
  const initial=(a.display_name?.[0]||a.username?.[0]||'W').toUpperCase();
  const is=following.has(p.author_id);
  const isCommenting=commenting===p.id;
  const isLiked=liked.has(p.id);
  const list=comments[p.id]||[];

  const talk=isCommenting&&<div className="explore-comment-area">
    {commentsLoading===p.id?<div className="explore-comment-loading">Loading comments…</div>:list.length?<div className="explore-comment-list">{list.map(c=>{const ca=c.profiles||{};return <div className="explore-comment-item" key={c.id}><ProfileLink username={ca.username}><div className="explore-comment-avatar">{ca.avatar_url?<img src={ca.avatar_url} alt=""/>:(ca.display_name?.[0]||ca.username?.[0]||'W').toUpperCase()}</div></ProfileLink><div><div className="explore-comment-item-head"><ProfileLink username={ca.username}><strong>{ca.display_name||ca.username||'WOLVEX member'}</strong></ProfileLink><span>{new Date(c.created_at).toLocaleString()}</span></div><p>{c.content}</p></div></div>})}</div>:<div className="explore-comment-empty">No comments yet.</div>}
    <form className="explore-comment-box" onSubmit={e=>{e.preventDefault();onSubmitComment(p)}}><input value={commentText} onChange={e=>onCommentTextChange(e.target.value)} placeholder="Write a comment…" maxLength={500} autoFocus/><button type="submit" disabled={commentBusy||!commentText.trim()}>{commentBusy?'POSTING…':'COMMENT'}</button></form>
    {commentStatus&&<p className="explore-comment-status">{commentStatus}</p>}
  </div>;

  if(exploreMode){
    const score=(p.like_count||0)*3+(p.comment_count||0)*4+(p.share_count||0)*5;
    return <article className={`xp-card${spotlight?' xp-card--spotlight':''}${homeAnimation?' animate__animated animate__fadeInUp':''}`} data-variant={variant} data-top={rank<=3?rank:undefined} style={{'--i':index,'--heat':heat,...(homeAnimation?{animationDelay:`${820 + index * 80}ms`,animationFillMode:'both'}:{})}}>
      <span className="xp-card__ring" aria-hidden="true"/>
      <span className="xp-card__glow" aria-hidden="true"/>
      <span className="xp-grain" aria-hidden="true"/>
      {spotlight&&<span className="xp-flag"><i/>#1 TRENDING</span>}
      <header className="xp-card__head">
        <span className="xp-card__rank"><b>{rank}</b><i>RANK</i></span>
        <ProfileLink username={a.username}><span className="xp-card__avatar">{av?<img src={av} alt=""/>:initial}</span></ProfileLink>
        <span className="xp-card__who"><ProfileLink username={a.username}><strong>{a.display_name||a.username||'WOLVEX member'}</strong></ProfileLink><span>@{a.username||'member'} · {ago(p.created_at)}</span></span>
        {p.author_id!==user.id&&<button type="button" className={`xp-follow${is?' is-following':''}`} onClick={()=>onFollow(p.author_id)}>{is?'Following':'Follow'}</button>}
      </header>
      {p.content?.trim()&&<p className="xp-card__text">{p.content}</p>}
      {p.media_url&&<div className="xp-card__media">
        {p.media_type==='video'?<video className="xp-card__asset" src={p.media_url} controls playsInline preload="metadata"/>:<img className="xp-card__asset" src={p.media_url} alt="" loading="lazy"/>}
        <span className="xp-card__vignette" aria-hidden="true"/>
        <span className="xp-card__badge">{p.media_type==='video'?<><PlayIcon/>VIDEO</>:'FRAME'}</span>
      </div>}
      <div className="xp-card__heat" aria-hidden="true"><i/></div>
      <footer className="xp-card__bar">
        <button type="button" className={`xp-act xp-act--like${isLiked?' is-liked':''}`} onClick={()=>onLike(p)} aria-pressed={isLiked} aria-label={`Like — ${p.like_count||0} likes`}><HeartIcon/><span>{compact(p.like_count)}</span></button>
        <button type="button" className={`xp-act xp-act--talk${isCommenting?' is-open':''}`} onClick={()=>onToggleComment(p)} aria-expanded={isCommenting} aria-label={`Comments — ${p.comment_count||0}`}><TalkIcon/><span>{compact(p.comment_count)}</span></button>
        <span className="xp-act xp-act--share" title={`${p.share_count||0} shares`}><ShareIcon/><span>{compact(p.share_count)}</span></span>
        <span className="xp-score">{compact(score)} SIGNAL</span>
      </footer>
      {talk}
    </article>;
  }

  return <article className={`post-card${homeAnimation?' animate__animated animate__fadeInUp':''}`} style={homeAnimation?{animationDelay:`${820 + index * 80}ms`,animationFillMode:'both'}:undefined}>
    <div className="post-header">
      <ProfileLink username={a.username}><div className="feed-avatar post-avatar">{av?<img src={av} alt=""/>:initial}</div></ProfileLink>
      <div className="post-author"><ProfileLink username={a.username}><strong>{a.display_name||a.username||'WOLVEX member'}</strong></ProfileLink><span>@{a.username||'member'} · {new Date(p.created_at).toLocaleString()}</span></div>
      {p.author_id!==user.id&&<button className={`follow-button ${is?'following':''}`} onClick={()=>onFollow(p.author_id)}>{is?'Following':'Follow'}</button>}
    </div>
    {p.content&&<p className="post-content">{p.content}</p>}
    {p.media_url&&(p.media_type==='video'?<video className="post-media" src={p.media_url} controls playsInline/>:<img className="post-media" src={p.media_url} alt="" loading="lazy"/>)}
    <div className="explore-interaction-row">
      <button type="button" className={`explore-interaction-button ${isLiked?'liked':''}`} onClick={()=>onLike(p)} aria-pressed={isLiked}>♡ <span>{p.like_count||0}</span></button>
      <button type="button" className={`explore-interaction-button ${isCommenting?'comment-open':''}`} onClick={()=>onToggleComment(p)} aria-expanded={isCommenting}>◌ <span>{p.comment_count||0}</span></button>
    </div>
    {talk}
  </article>
}
