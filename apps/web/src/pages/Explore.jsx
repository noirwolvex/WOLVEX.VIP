import React,{useEffect,useMemo,useRef,useState} from 'react';
import ExplorePost from '../components/ExplorePost';
import { compact } from '../lib/format';

const STREAMS=[
  {key:'posts',index:'01',title:'Signal posts',blurb:'Text-only momentum, ranked by live engagement.',tag:'TRENDING'},
  {key:'videos',index:'02',title:'Motion',blurb:'The clips pulling the most attention right now.',tag:'WATCH'},
  {key:'images',index:'03',title:'Visuals',blurb:'Frames the network keeps coming back to.',tag:'FEATURED'}
];
const SORTS=[['heat','Trending'],['fresh','Fresh'],['talk','Discussed']];
const STEP=12;
const signal=p=>(p.like_count||0)*3+(p.comment_count||0)*4+(p.share_count||0)*5;
const reduced=()=>typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function Count({value}){
  const [n,setN]=useState(0);
  const from=useRef(0);
  useEffect(()=>{
    if(reduced()){from.current=value;setN(value);return}
    const start=from.current,delta=value-start,t0=performance.now(),dur=780;
    let id=requestAnimationFrame(function step(now){
      const k=Math.min(1,(now-t0)/dur),eased=1-Math.pow(1-k,3);
      setN(Math.round(start+delta*eased));
      if(k<1)id=requestAnimationFrame(step);else from.current=value;
    });
    return()=>cancelAnimationFrame(id);
  },[value]);
  return <b>{compact(n)}</b>;
}

export default function Explore({explore,postProps}){
  const [view,setView]=useState('all');
  const [sort,setSort]=useState('heat');
  const [shown,setShown]=useState({posts:STEP,videos:STEP,images:STEP});
  const root=useRef(null);

  const streams=useMemo(()=>STREAMS.map(s=>{
    const raw=explore[s.key]||[];
    const list=sort==='fresh'?[...raw].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at))
      :sort==='talk'?[...raw].sort((a,b)=>(b.comment_count||0)-(a.comment_count||0)||signal(b)-signal(a))
      :[...raw].sort((a,b)=>signal(b)-signal(a));
    return {...s,list,max:list.reduce((m,p)=>Math.max(m,signal(p)),0)||1};
  }),[explore,sort]);

  const all=useMemo(()=>streams.flatMap(s=>s.list),[streams]);
  const stats=useMemo(()=>{
    const reach=all.reduce((t,p)=>t+(p.like_count||0)+(p.comment_count||0)+(p.share_count||0),0);
    return [
      {label:'Ranked signals',value:all.length,w:'100%'},
      {label:'Total engagement',value:reach,w:'78%'},
      {label:'Voices in play',value:new Set(all.map(p=>p.author_id)).size,w:'54%'}
    ];
  },[all]);
  const ticker=useMemo(()=>[...all].sort((a,b)=>signal(b)-signal(a)).slice(0,10)
    .map(p=>({id:p.id,name:p.profiles?.display_name||p.profiles?.username||'WOLVEX member',value:signal(p)})),[all]);
  const visible=useMemo(()=>streams.filter(s=>view==='all'||view===s.key),[streams,view]);

  useEffect(()=>{setShown({posts:STEP,videos:STEP,images:STEP})},[view,sort]);

  /* Scroll reveal — cards and sections rise in as they enter the viewport. */
  useEffect(()=>{
    const el=root.current;
    if(!el||typeof IntersectionObserver==='undefined')return;
    const io=new IntersectionObserver(entries=>{
      entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('is-in');io.unobserve(e.target)}});
    },{threshold:.05,rootMargin:'0px 0px -6% 0px'});
    el.querySelectorAll('.xp-section:not(.is-in),.xp-card:not(.is-in)').forEach(n=>io.observe(n));
    return()=>io.disconnect();
  },[visible,shown]);

  /* One delegated pointer listener drives the spotlight + tilt on every card. */
  useEffect(()=>{
    const el=root.current;
    if(!el||reduced())return;
    let frame=0,pending=null,last=null;
    const rest=card=>{card.style.setProperty('--rx','0deg');card.style.setProperty('--ry','0deg')};
    const paint=()=>{
      frame=0;
      if(!pending)return;
      const {card,x,y}=pending,r=card.getBoundingClientRect();
      if(!r.width||!r.height)return;
      const px=(x-r.left)/r.width,py=(y-r.top)/r.height;
      card.style.setProperty('--mx',`${(px*100).toFixed(1)}%`);
      card.style.setProperty('--my',`${(py*100).toFixed(1)}%`);
      card.style.setProperty('--rx',`${((.5-py)*3.4).toFixed(2)}deg`);
      card.style.setProperty('--ry',`${((px-.5)*4.2).toFixed(2)}deg`);
    };
    const move=e=>{
      if(e.pointerType==='touch')return;
      const card=e.target instanceof Element?e.target.closest('.xp-card'):null;
      if(card!==last){if(last)rest(last);last=card}
      if(!card)return;
      pending={card,x:e.clientX,y:e.clientY};
      if(!frame)frame=requestAnimationFrame(paint);
    };
    const leave=()=>{if(last){rest(last);last=null}};
    el.addEventListener('pointermove',move,{passive:true});
    el.addEventListener('pointerleave',leave);
    return()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerleave',leave);if(frame)cancelAnimationFrame(frame)};
  },[]);

  const tabs=[{key:'all',label:'All streams',count:all.length},...streams.map(s=>({key:s.key,label:s.title,count:s.list.length}))];

  return <div className="xplore" ref={root}>
    <header className="xp-hero">
      <div className="xp-hero__fx" aria-hidden="true">
        <span className="xp-orb xp-orb--a"/><span className="xp-orb xp-orb--b"/><span className="xp-orb xp-orb--c"/>
        <span className="xp-mesh"/><span className="xp-radar"/><span className="xp-scan"/><span className="xp-grain"/>
      </div>
      <div className="xp-hero__body">
        <div>
          <p className="xp-kicker"><i className="xp-pulse"/>Explore / Trending</p>
          <h1 className="xp-title">What the world is <em>engaging</em> with.</h1>
          <p className="xp-sub">A live ranking of everything moving across WOLVEX — posts, motion and visuals, ordered by the attention they are earning right now.</p>
        </div>
        <div className="xp-stats">
          {stats.map(s=><div className="xp-stat" key={s.label}><Count value={s.value}/><span>{s.label}</span><i style={{'--w':s.w}}/></div>)}
        </div>
      </div>
      {ticker.length>0&&<div className="xp-ticker" aria-hidden="true">
        <div className="xp-ticker__track">
          {[...ticker,...ticker].map((t,i)=><span className="xp-tick" key={`${t.id}-${i}`}><i/><strong>{t.name}</strong><em>{compact(t.value)}</em></span>)}
        </div>
      </div>}
    </header>

    <div className="xp-rail">
      <div className="xp-tabs" role="tablist" aria-label="Explore streams">
        {tabs.map(t=><button key={t.key} type="button" role="tab" aria-selected={view===t.key} className="xp-tab" onClick={()=>setView(t.key)}>{t.label}<i>{t.count}</i></button>)}
      </div>
      <div className="xp-sorts">
        <span>Order</span>
        {SORTS.map(([key,label])=><button key={key} type="button" className="xp-sort" aria-pressed={sort===key} onClick={()=>setSort(key)}>{label}</button>)}
      </div>
    </div>

    {visible.map(s=>{
      const limit=shown[s.key]||STEP;
      const rest=Math.max(0,s.list.length-limit);
      return <section className="xp-section" key={s.key} aria-label={s.title}>
        <div className="xp-section__head">
          <span className="xp-section__index">{s.index}</span>
          <div className="xp-section__titles"><h2>{s.title}</h2><p>{s.blurb}</p></div>
          <span className="xp-section__tag">{s.tag}</span>
          <span className="xp-section__count">{s.list.length}</span>
        </div>
        {s.list.length?<div className={`xp-cards xp-cards--${s.key}`}>
          {s.list.slice(0,limit).map((p,i)=><ExplorePost key={p.id} p={p} exploreMode index={i} rank={i+1} variant={s.key==='images'?'image':s.key==='videos'?'video':'post'} heat={Math.max(.08,signal(p)/s.max)} spotlight={s.key!=='images'&&i===0&&sort==='heat'} {...postProps}/>)}
        </div>:<div className="xp-empty">No signal in this stream yet.</div>}
        {rest>0&&<button type="button" className="xp-more" onClick={()=>setShown(prev=>({...prev,[s.key]:limit+STEP}))}>Reveal <b>{Math.min(STEP,rest)}</b> more</button>}
      </section>;
    })}
  </div>
}
