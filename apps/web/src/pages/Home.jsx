import React from 'react';
import Rooms from '../Rooms';
import ExplorePost from '../components/ExplorePost';
import HomeIdentityFlipCard from '../components/HomeIdentityFlipCard';
import HomeCommunityCards from '../components/HomeCommunityCards';
import HomePublishCard from '../components/HomePublishCard';
import '../components/home-heading-identity.css';
import '../home-hero-cleanup.css';
import '../home-feed-width.css';
import 'animate.css';

/* Chapter rules give the scroll a spine: they label the sections that already
   exist and are pure presentation — every one lives inside the element it
   labels, so home-section-visibility.js keeps hiding them together. */
function Chapter({no,title,note}){
  return <h2 className="cine-chapter">
    <span className="cine-chapter-no">{no}</span>
    <span className="cine-chapter-title">{title}</span>
    <span className="cine-chapter-line" aria-hidden="true"/>
    <span className="cine-chapter-note">{note}</span>
  </h2>
}

export default function Home({user,posts,postProps,greeting,image,initial,composer,setComposer,media,setMedia,publish,error}){
  return <>
    <div className="home-heading-identity">
      <div className="dashboard-heading home-heading-animate">
        <div>
          <p className="dashboard-kicker home-heading-kicker animate__animated animate__fadeIn">HOME / PERSONAL FEED</p>
          <h1 className="home-heading-title animate__animated animate__fadeIn">Good to see you, <em>{greeting}</em>.</h1>
          <p className="home-heading-description animate__animated animate__fadeIn">All public posts from WOLVEX.</p>
          <span className="cine-cue" aria-hidden="true"><i/>SCROLL</span>
        </div>
      </div>
      <HomeIdentityFlipCard />
    </div>
    <section className="home-all-only home-community-slot cine-act" data-home-all-only="true">
      <Chapter no="01" title="SIGNALS" note="Stories · 24 hours"/>
      <HomeCommunityCards />
    </section>
    <section className="home-all-only cine-act" data-home-all-only="true">
      <Chapter no="02" title="ROOMS" note="Live spaces"/>
      <Rooms user={user}/>
    </section>
    <section className="home-all-only home-publish-slot cine-act" data-home-all-only="true">
      <Chapter no="03" title="COMPOSE" note="Share something"/>
      <HomePublishCard composer={composer} setComposer={setComposer} media={media} setMedia={setMedia} publish={publish} error={error}/>
    </section>
    <div className="cine-act">
      <Chapter no="04" title="THE FEED" note="Everything public"/>
      <div className="feed-list">{posts.map((p,index)=><ExplorePost key={p.id} p={p} {...postProps} homeAnimation index={index}/>)}</div>
      <div className="cine-endcap" aria-hidden="true">WOLVEX<span>.</span>VIP</div>
    </div>
  </>
}
