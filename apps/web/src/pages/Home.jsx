import React from 'react';
import Rooms from '../Rooms';
import ExplorePost from '../components/ExplorePost';
import HomeIdentityFlipCard from '../components/HomeIdentityFlipCard';
import '../components/home-heading-identity.css';

export default function Home({user,posts,postProps,greeting,image,initial,composer,setComposer,media,setMedia,publish,error}){
  return <>
    <div className="home-heading-identity">
      <div className="dashboard-heading">
        <div><p className="dashboard-kicker">HOME / PERSONAL FEED</p><h1>Good to see you, <em>{greeting}</em>.</h1><p>All public posts from WOLVEX.</p></div>
      </div>
      <HomeIdentityFlipCard />
    </div>
    <Rooms user={user}/>
    <form className="composer-card" onSubmit={publish}>
      <div className="composer-top"><div className="feed-avatar">{image?<img src={image} alt=""/>:initial}</div><textarea id="post-composer" className="composer-input composer-textarea" value={composer} onChange={e=>setComposer(e.target.value)} placeholder="Share an idea, project, question or opportunity…"/></div>
      {media&&<div className="selected-media">{media.name}</div>}
      <div className="composer-actions"><label className="composer-media-button" htmlFor="post-media-input"><span>◫</span> Media</label><input hidden id="post-media-input" type="file" accept="image/*,video/*" onChange={e=>setMedia(e.target.files?.[0]||null)}/><button type="submit" disabled={!composer.trim()&&!media}>Publish</button></div>
      {error&&<p className="post-error">{error}</p>}
    </form>
    <div className="feed-list">{posts.map(p=><ExplorePost key={p.id} p={p} {...postProps}/>)}</div>
  </>
}
