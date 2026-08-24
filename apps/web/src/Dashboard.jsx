import React,{useEffect,useMemo,useState}from'react';
import{supabase}from'./lib/supabase';
import Messages from'./Messages';
import RoomPage from'./RoomPage';
import Home from'./pages/Home';
import Explore from'./pages/Explore';
import NoirWolvex from'./pages/NoirWolvex';
import Community from'./pages/Community';
import Notifications from'./pages/Notifications';
import'./dashboard-pages-polish.css';
import'./notifications-redesign.css';
import'./dashboard-topnav.css';
import'./noir-wolvex-page.css';
import'./explore-interactions.css';
import'./home-redesign.css';
import'./community-shell.css';
import'./community-art-direction.css';

const nav=[['home','Home','⌂'],['explore','Explore','◈'],['noir','NOIR WOLVEX','✦'],['messages','Messages','✉'],['notifications','Notifications','◌'],['profile','Profile','◎']];
const fields='id,author_id,content,media_url,media_type,created_at,like_count,comment_count,share_count,profiles!posts_author_id_fkey(username,display_name,avatar_url)';

export default function Dashboard({user,profile,onLogout,loading}){
  const[active,setActive]=useState('home');
  const[roomSlug,setRoomSlug]=useState(()=>{const m=window.location.hash.match(/^#\/room\/([^/?#]+)$/);return m?decodeURIComponent(m[1]):null});
  const[communityRoute,setCommunityRoute]=useState(()=>/^#\/community\/([^/?#]+)$/.test(window.location.hash));
  const[communities,setCommunities]=useState([]);
  const[posts,setPosts]=useState([]),[explore,setExplore]=useState({posts:[],videos:[],images:[]}),[following,setFollowing]=useState(new Set()),[suggestions,setSuggestions]=useState([]),[liked,setLiked]=useState(new Set());
  const[composer,setComposer]=useState(''),[media,setMedia]=useState(null),[error,setError]=useState('');
  const[notifications,setNotifications]=useState([]),[unread,setUnread]=useState(0);
  const[commenting,setCommenting]=useState(null),[comments,setComments]=useState({}),[commentsLoaded,setCommentsLoaded]=useState(new Set()),[commentsLoading,setCommentsLoading]=useState(null),[commentText,setCommentText]=useState(''),[commentBusy,setCommentBusy]=useState(false),[commentStatus,setCommentStatus]=useState('');
  const image=profile?.avatar_url||user?.user_metadata?.picture||'';
  const initial=(profile?.display_name?.[0]||profile?.username?.[0]||'W').toUpperCase();
  const greeting=useMemo(()=>profile?.display_name||profile?.username||'WOLVEX',[profile]);

  const loadFollowing=async()=>{const{data,e}=await supabase.from('follows').select('following_id').eq('follower_id',user.id);if(e){setError(e.message);return new Set()}const s=new Set((data||[]).map(x=>x.following_id));setFollowing(s);return s};
  const loadPeople=async(s)=>{let q=supabase.from('profiles').select('id,username,display_name,avatar_url,bio').neq('id',user.id).order('created_at',{ascending:false}).limit(8);if(s.size)q=q.not('id','in',`(${[...s].join(',')})`);const{data,e}=await q;if(e)setError(e.message);else setSuggestions(data||[])};
  const loadPosts=async()=>{const{data,e}=await supabase.from('posts').select(fields).order('created_at',{ascending:false}).limit(30);if(e){setError(e.message);return}setPosts(data||[]);const ids=(data||[]).map(p=>p.id);if(ids.length){const{data:mine}=await supabase.from('post_likes').select('post_id').eq('user_id',user.id).in('post_id',ids);setLiked(new Set((mine||[]).map(x=>x.post_id)))}};
  const loadExplore=async()=>{const rank=q=>q.order('like_count',{ascending:false}).order('comment_count',{ascending:false}).order('share_count',{ascending:false}).order('created_at',{ascending:false});const[a,b,c]=await Promise.all([rank(supabase.from('posts').select(fields).is('media_type',null)).limit(30),rank(supabase.from('posts').select(fields).eq('media_type','video')).limit(40),rank(supabase.from('posts').select(fields).eq('media_type','image')).limit(50)]);const all=[...(a.data||[]),...(b.data||[]),...(c.data||[])];if(all.length){const{data:mine}=await supabase.from('post_likes').select('post_id').eq('user_id',user.id).in('post_id',all.map(p=>p.id));setLiked(new Set((mine||[]).map(x=>x.post_id)))}setExplore({posts:a.data||[],videos:b.data||[],images:c.data||[]})};
  const loadNotifications=async()=>{const{data,e}=await supabase.from('notifications').select('id,actor_id,type,created_at,read_at').eq('recipient_id',user.id).order('created_at',{ascending:false}).limit(20);if(e){setError(e.message);return}const ids=[...new Set((data||[]).map(n=>n.actor_id))];const{data:rows}=ids.length?await supabase.from('profiles').select('id,username,display_name,avatar_url').in('id',ids):{data:[]};const by=Object.fromEntries((rows||[]).map(p=>[p.id,p]));const out=(data||[]).map(n=>({...n,actor:by[n.actor_id]}));setNotifications(out);setUnread(out.filter(n=>!n.read_at).length)};
  const loadCommunities=async()=>{const{data,e}=await supabase.from('communities').select('id,slug,name,description,image,members,channels,created_at').eq('owner_id',user.id).order('created_at',{ascending:false});if(e){setError(e.message);return}setCommunities((data||[]).map(c=>({...c,image:c.image||'',channels:Array.isArray(c.channels)?c.channels:['general'],createdAt:c.created_at}))) };
  const markAllRead=async()=>{const ids=notifications.filter(n=>!n.read_at).map(n=>n.id);if(ids.length){await supabase.from('notifications').update({read_at:new Date().toISOString()}).in('id',ids);await loadNotifications()}};
  const updatePostCount=(postId,key,delta)=>{const apply=list=>list.map(p=>p.id===postId?{...p,[key]:Math.max(0,(p[key]||0)+delta)}:p);setPosts(apply);setExplore(prev=>({posts:apply(prev.posts),videos:apply(prev.videos),images:apply(prev.images)}))};
  const loadComments=async postId=>{setCommentsLoading(postId);setCommentStatus('');try{const{data,e}=await supabase.from('post_comments').select('id,post_id,author_id,content,created_at').eq('post_id',postId).order('created_at',{ascending:true});if(e)throw e;const ids=[...new Set((data||[]).map(c=>c.author_id))];const{data:rows}=ids.length?await supabase.from('profiles').select('id,username,display_name,avatar_url').in('id',ids):{data:[]};const by=Object.fromEntries((rows||[]).map(p=>[p.id,p]));const out=(data||[]).map(c=>({...c,profiles:by[c.author_id]}));setComments(prev=>({...prev,[postId]:out}));setCommentsLoaded(prev=>new Set([...prev,postId]))}catch(e){setCommentStatus(e instanceof Error?e.message:'Unable to load comments')}finally{setCommentsLoading(null)}};

  useEffect(()=>{(async()=>{const s=await loadFollowing();await Promise.all([loadPosts(),loadExplore(),loadPeople(s),loadNotifications(),loadCommunities()])})();const ch=supabase.channel(`notif:${user.id}`).on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications',filter:`recipient_id=eq.${user.id}`},loadNotifications).subscribe();const onHashChange=()=>{const communityMatch=window.location.hash.match(/^#\/community\/([^/?#]+)$/);if(communityMatch){setCommunityRoute(true);return}setCommunityRoute(false);const m=window.location.hash.match(/^#\/room\/([^/?#]+)$/);setRoomSlug(m?decodeURIComponent(m[1]):null);if(!m&&!window.location.hash.startsWith('#/profile'))setActive('home');};window.addEventListener('hashchange',onHashChange);return()=>{supabase.removeChannel(ch);window.removeEventListener('hashchange',onHashChange)}},[]);
  useEffect(()=>{const onCommunity=event=>{if(event.detail?.action==='create')setActive('community');};document.addEventListener('noir:community',onCommunity);return()=>document.removeEventListener('noir:community',onCommunity)},[]);

  const publish=async e=>{e.preventDefault();if(!composer.trim()&&!media)return;setError('');try{let url=null,type=null;if(media){type=media.type.startsWith('video/')?'video':'image';const ext=media.name.split('.').pop()||'bin',path=`${user.id}/${crypto.randomUUID()}.${ext}`;const{error:e1}=await supabase.storage.from('post-media').upload(path,media,{contentType:media.type});if(e1)throw e1;url=supabase.storage.from('post-media').getPublicUrl(path).data.publicUrl}const{error:e2}=await supabase.from('posts').insert({author_id:user.id,content:composer.trim()||' ',media_url:url,media_type:type});if(e2)throw e2;setComposer('');setMedia(null);await Promise.all([loadPosts(),loadExplore()])}catch(e){setError(e?.message||e?.error_description||'Unable to publish')}};
  const like=async p=>{const has=liked.has(p.id),delta=has?-1:1;setLiked(prev=>{const next=new Set(prev);has?next.delete(p.id):next.add(p.id);return next});updatePostCount(p.id,'like_count',delta);const r=has?await supabase.from('post_likes').delete().eq('post_id',p.id).eq('user_id',user.id):await supabase.from('post_likes').insert({post_id:p.id,user_id:user.id});if(r.error){setLiked(prev=>{const next=new Set(prev);has?next.add(p.id):next.delete(p.id);return next});updatePostCount(p.id,'like_count',-delta);setCommentStatus(r.error.message)}};
  const submitComment=async p=>{const text=commentText.trim();if(!text)return;setCommentBusy(true);setCommentStatus('');try{const{data:created,error:e}=await supabase.from('post_comments').insert({post_id:p.id,author_id:user.id,content:text}).select('id,post_id,author_id,content,created_at').single();if(e)throw e;const comment={...created,profiles:{id:user.id,username:profile?.username,display_name:profile?.display_name,avatar_url:profile?.avatar_url}};setComments(prev=>({...prev,[p.id]:[...(prev[p.id]||[]),comment]}));setCommentsLoaded(prev=>new Set([...prev,p.id]));setCommentText('');setCommentStatus('Comment added');updatePostCount(p.id,'comment_count',1);setTimeout(()=>setCommentStatus(''),1400)}catch(e){setCommentStatus(e instanceof Error?e.message:'Unable to add comment')}finally{setCommentBusy(false)}};
  const toggleComment=async post=>{setCommentStatus('');setCommentText('');if(commenting===post.id){setCommenting(null);return}setCommenting(post.id);if(!commentsLoaded.has(post.id))await loadComments(post.id)};
  const follow=async id=>{const has=following.has(id),r=has?await supabase.from('follows').delete().eq('follower_id',user.id).eq('following_id',id):await supabase.from('follows').insert({follower_id:user.id,following_id:id});if(!r.error){const s=new Set(following);has?s.delete(id):s.add(id);setFollowing(s);await Promise.all([loadPosts(),loadPeople(s)])}};
  const note=n=>{const name=n.actor?.display_name||n.actor?.username||'Someone';return n.type==='follow'?`${name} followed you`:n.type==='like'?`${name} liked your post`:n.type==='comment'?`${name} commented on your post`:`${name} shared your post`};
  const postProps={user,following,liked,comments,commenting,commentText,commentBusy,commentStatus,commentsLoading,onFollow:follow,onLike:like,onToggleComment:toggleComment,onCommentTextChange:setCommentText,onSubmitComment:submitComment};

  const currentPage=active==='messages'?<Messages user={user} profile={profile}/>:active==='explore'?<Explore explore={explore} postProps={postProps}/>:active==='noir'?<NoirWolvex/>:active==='community'?<Community user={user} communities={communities} setCommunities={setCommunities} onBack={()=>setActive('noir')}/>:active==='notifications'?<Notifications notifications={notifications} unread={unread} onMarkAllRead={markAllRead} note={note}/>:<Home user={user} posts={posts} postProps={postProps} greeting={greeting} image={image} initial={initial} composer={composer} setComposer={setComposer} media={media} setMedia={setMedia} publish={publish} error={error}/>;

  if(communityRoute)return <main className="dashboard-shell" aria-hidden="true" style={{display:'none'}}/>;

  return <main className="dashboard-shell">
    {roomSlug?<RoomPage user={user} slug={roomSlug} onBack={()=>{window.location.hash='#/home';setRoomSlug(null)}}/>:<>
      <aside className="dashboard-sidebar">
        <div className="dashboard-brand-row"><div className="dashboard-mark">W</div><div><strong>WOLVEX<span>.</span>VIP</strong><small>PRIVATE BETA</small></div></div>
        <nav className="dashboard-nav">{nav.map(([id,label,icon])=><button key={id} className={active===id?'active':''} onClick={()=>id==='profile'?window.location.hash='#/profile':setActive(id)}><span className="nav-icon">{icon}</span><span>{label}</span>{id==='notifications'&&unread>0&&<span className="nav-badge">{unread}</span>}</button>)}</nav>
        <div className="sidebar-spacer"/>
        <div className="sidebar-profile"><div className="mini-avatar">{image?<img src={image} alt=""/>:initial}</div><div className="sidebar-profile-text"><strong>{greeting}</strong><span>@{profile?.username}</span></div></div>
        <button className="sidebar-signout" onClick={onLogout} disabled={loading}>{loading?'Signing out…':'Sign out'}</button>
      </aside>
      <section className="dashboard-main">
        <header className="dashboard-topbar"><div className="mobile-brand"><div className="dashboard-mark">W</div><strong>WOLVEX<span>.</span>VIP</strong></div><div className="dashboard-search"><span>⌕</span><input placeholder="Search WOLVEX…"/></div><div className="dashboard-actions"><button className="icon-button" onClick={()=>setActive('notifications')}>{unread?'●':'◌'}</button><button className="icon-button" onClick={()=>setActive('messages')}>✉</button><button className="icon-button" aria-label="Open profile" title="PROFILE" onClick={()=>window.location.hash='#/profile'}>◎</button></div></header>
        <div className="dashboard-content"><div className="dashboard-center">{currentPage}</div>
          <aside className="dashboard-rightbar"><div className="identity-card"><div className="identity-banner"/><div className="identity-body"><div className="identity-avatar">{image?<img src={image} alt=""/>:initial}</div><h3>{greeting}</h3><span>@{profile?.username}</span>{profile?.bio&&<p>{profile.bio}</p>}<div className="identity-meta"><span>{user.email}</span></div></div></div>
            <div className="side-card"><div className="side-card-head"><span>FOR YOU</span><button type="button" onClick={()=>setActive('explore')}>Explore</button></div>{suggestions.length?suggestions.map(p=><div className="suggestion" key={p.id}><div className="suggestion-avatar">{p.avatar_url?<img src={p.avatar_url} alt=""/>:(p.display_name?.[0]||'W').toUpperCase()}</div><div><strong>{p.display_name||p.username}</strong><span>@{p.username}</span></div><button type="button" onClick={()=>follow(p.id)}>+</button></div>):<div className="suggestion-empty">No new people to suggest.</div>}</div>
          </aside>
        </div>
      </section>
    </>}
  </main>
}
