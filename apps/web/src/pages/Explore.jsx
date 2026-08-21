import React from 'react';
import ExplorePost from '../components/ExplorePost';

export default function Explore({explore,postProps}){
  return <>
    <div className="dashboard-heading"><div><p className="dashboard-kicker">EXPLORE / TRENDING</p><h1>What the world is <em>engaging</em> with.</h1><p>Discover the posts, videos and images getting the most attention across WOLVEX.</p></div></div>
    {[['Top 30 posts',explore.posts,'explore-post-grid'],['Top 40 videos',explore.videos,'explore-video-grid'],['Top 50 images',explore.images,'explore-image-grid']].map(([title,list,cls])=><section className={`explore-section ${cls==='explore-image-grid'?'explore-media-section':''}`} key={title}>
      <div className="explore-section-head"><h2>{title}</h2><span>{list.length}</span></div>
      <div className={cls}>{list.map(p=><ExplorePost key={p.id} p={p} exploreMode {...postProps}/>)}</div>
    </section>)}
  </>
}
