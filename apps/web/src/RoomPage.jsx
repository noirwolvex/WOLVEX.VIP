import React,{useEffect,useState}from'react';
import{supabase}from'./lib/supabase';
import RoomChat from'./RoomChat';
import'./rooms.css';
import'./room-page-layout.css';
import'./room-redesign.css';
import'./wolvex-room.css';
import'./dashboard-pages-polish.css';

export default function RoomPage({user,slug,onBack}){
 const[room,setRoom]=useState(null),[score,setScore]=useState(0),[member,setMember]=useState(false),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let mounted=true;(async()=>{try{setLoading(true);const{data:r,error:re}=await supabase.from('rooms').select('*').eq('slug',slug).maybeSingle();if(re)throw re;if(!r){throw new Error('Room not found.')}const[{data:s,error:se},{data:m,error:me}]=await Promise.all([supabase.rpc('ensure_user_score'),supabase.from('room_members').select('room_id').eq('user_id',user.id).eq('room_id',r.id).maybeSingle()]);if(se||me)throw se||me;if(!mounted)return;setRoom(r);setScore(s?.score||0);setMember(Boolean(m));}catch(e){if(mounted)setError(e instanceof Error?e.message:'Unable to load room.');}finally{if(mounted)setLoading(false)}})();return()=>{mounted=false}},[slug,user.id]);
 const join=async()=>{if(!room||score<room.min_score)return;setBusy(true);setError('');const{error:e}=await supabase.rpc('join_room',{target_room_id:room.id});if(e)setError(e.message);else setMember(true);setBusy(false)};
 if(loading)return <section className={`room-page ${slug==='wolvex'?'room-page-wolvex':''}`}><div className="room-page-shell"><button className="room-page-back" type="button" onClick={onBack}>← Back to Home</button><div className="room-page-loading">Loading room…</div></div></section>;
 if(error&&!room)return <section className={`room-page ${slug==='wolvex'?'room-page-wolvex':''}`}><div className="room-page-shell"><button className="room-page-back" type="button" onClick={onBack}>← Back to Home</button><div className="room-page-error">{error}</div></div></section>;
 return <section className={`room-page ${slug==='wolvex'?'room-page-wolvex':''}`}><div className="room-page-shell"><button className="room-page-back" type="button" onClick={onBack}>← Back to Home</button>{room&&member?<RoomChat room={room} user={user} onClose={onBack}/>:<div className="room-gate"><div className="room-gate-kicker">WOLVEX / ROOM #{room?.rank}</div><h1>{room?.name}</h1><p>{room?.description}</p><div className="room-gate-meta"><span>Your Score <strong>{score.toLocaleString()}</strong></span><span>Required <strong>{room?.min_score.toLocaleString()}</strong></span></div>{score>=Number(room?.min_score||0)?<button type="button" className="room-gate-join" onClick={join} disabled={busy}>{busy?'Joining…':'Join room'}</button>:<p className="room-gate-locked">You need {Number(room?.min_score||0).toLocaleString()} Score to enter.</p>}{error&&<p className="rooms-error">{error}</p>}</div>}</div></section>;
}
