import React from 'react';
import Rooms from '../Rooms';
import ExplorePost from '../components/ExplorePost';
import HomeIdentityFlipCard from '../components/HomeIdentityFlipCard';
import HomeCommunityCards from '../components/HomeCommunityCards';
import HomePublishCard from '../components/HomePublishCard';
import '../components/home-heading-identity.css';
import 'animate.css';

export default function Home({user,posts,postProps,greeting,image,initial,composer,setComposer,media,setMedia,publish,error}){
  return <>
    <div className="home-heading-identity">
      <div className="dashboard-heading home-heading-animate">
        <div>
          <p className="dashboard-kicker home-heading-kicker animate__animated animate__fadeIn">HOME / PERSONAL FEED</p>
          <h1 className="home-heading-title animate__animated animate__fadeIn">Good to see you, <em>{greeting}</em>.</h1>
          <p className="home-heading-description animate__animated animate__fadeIn">All public posts from WOLVEX.</p>
        </div>
      </div>
      <HomeIdentityFlipCard />
    </div>
    <section className="home-all-only home-community-slot" data-home-all-only="true"><HomeCommunityCards /></section>
    <Rooms user={user}/>
    <section className="home-all-only home-publish-slot" data-home-all-only="true"><HomePublishCard composer={composer} setComposer={setComposer} media={media} setMedia={setMedia} publish={publish} error={error}/></section>
    <div className="feed-list">{posts.map((p,index)=><ExplorePost key={p.id} p={p} {...postProps} homeAnimation index={index}/>)}</div>
  </>
}
