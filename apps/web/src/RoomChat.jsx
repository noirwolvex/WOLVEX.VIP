import React,{useEffect,useRef,useState}from'react';
import{supabase}from'./lib/supabase';
const CHAT_URL=import.meta.env.VITE_CHAT_URL||'ws://localhost:8787';

export default function RoomChat({room,user,onClose}){
 const [messages,setMessages]=useState([]),[draft,setDraft]=useState(''),[online,setOnline]=useState([]),[typing,setTyping]=useState(false),[error,setError]=useState(''),[connecting,setConnecting]=useState(true);
 const ws=useRef(null),typingTimer=useRef(null),retryTimer=useRef(null),retryCount=useRef(0),unmounted=useRef(false),end=useRef(null);
 useEffect(()=>{
  let alive=true;
  unmounted.current=false;
  const connect=async()=>{
   try{
    const {data,error:e}=await supabase.auth.getSession();
    if(e||!data.session)throw e||new Error('Session expired');
    const token=data.session.access_token;
    const base=CHAT_URL.replace(/^http/,'ws').replace(/\/$/,'');
    setConnecting(true);
    setError('');
    const socket=new WebSocket(`${base}/ws/room/${encodeURIComponent(room.id)}`,['bearer',token]);
    ws.current=socket;
    socket.onopen=()=>{
      if(!alive)return;
      retryCount.current=0;
      setConnecting(false);
      setError('');
      socket.send(JSON.stringify({type:'ping'}));
    };
    socket.onmessage=e=>{
      try{
       const p=JSON.parse(e.data);
       if(p.type==='pong')return;
       if(p.type==='history')setMessages(p.messages||[]);
       else if(p.type==='message'&&p.message)setMessages(x=>x.some(m=>m.id===p.message.id)?x:[...x,p.message]);
       else if(p.type==='presence')setOnline(p.onlineUserIds||[]);
       else if(p.type==='typing'&&p.userId!==user.id)setTyping(Boolean(p.isTyping));
       else if(p.type==='error')setError(p.message||'Room error.');
      }catch{setError('Invalid room response.');}
    };
    socket.onerror=()=>{
      if(!alive)return;
      setConnecting(false);
    };
    socket.onclose=event=>{
      if(!alive)return;
      ws.current=null;
      setConnecting(false);
      setOnline([]);
      setTyping(false);
      if(event.code!==1000 && retryCount.current<4){
        const attempt=++retryCount.current;
        setError(`Reconnecting to room… (${attempt}/4)`);
        retryTimer.current=setTimeout(connect,Math.min(1000*attempt,4000));
      }else if(event.code!==1000){
        setError(`Room connection closed (${event.code}).`);
      }
    };
   }catch(e){
    if(!alive)return;
    setConnecting(false);
    if(retryCount.current<4){
      const attempt=++retryCount.current;
      setError(`Reconnecting to room… (${attempt}/4)`);
      retryTimer.current=setTimeout(connect,Math.min(1000*attempt,4000));
    }else setError(e instanceof Error?e.message:'Unable to connect to room.');
   }
  };
  connect();
  return()=>{alive=false;unmounted.current=true;if(retryTimer.current)clearTimeout(retryTimer.current);if(ws.current){ws.current.close(1000,'leave room');ws.current=null;}if(typingTimer.current)clearTimeout(typingTimer.current)};
 },[room.id,user.id]);
 useEffect(()=>{end.current?.scrollIntoView({behavior:'smooth'})},[messages,typing]);
 const sendTyping=v=>{if(ws.current?.readyState===WebSocket.OPEN)ws.current.send(JSON.stringify({type:'typing',isTyping:v}))};
 const onChange=e=>{const v=e.target.value;setDraft(v);sendTyping(Boolean(v.trim()));if(typingTimer.current)clearTimeout(typingTimer.current);typingTimer.current=setTimeout(()=>sendTyping(false),900)};
 const send=e=>{e.preventDefault();const content=draft.trim();if(!content||ws.current?.readyState!==WebSocket.OPEN)return;sendTyping(false);ws.current.send(JSON.stringify({type:'message',content}));setDraft('')};
 return <section className="room-chat"><header className="room-chat-head"><div><p>ROOM #{room.rank}</p><h3>{room.name}</h3><span>{online.length} online · {room.description}</span></div><div className="room-chat-actions"><i className={connecting?'':'on'}></i><strong>{connecting?'CONNECTING':error&&retryCount.current>0?'RETRYING':'LIVE'}</strong><button onClick={onClose} type="button">Close</button></div></header><div className="room-chat-body">{messages.length?messages.map(m=><article key={m.id} className={`room-message ${m.senderId===user.id?'mine':''}`}><div className="room-message-avatar">{m.senderName?.[0]?.toUpperCase()||'W'}</div><div><div className="room-message-meta"><strong>{m.senderName||m.senderId.slice(0,8)}</strong><time>{new Date(m.createdAt).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</time></div><p>{m.content}</p></div></article>):<div className="room-empty">No one has spoken here yet. Start the room.</div>}{typing&&<div className="room-typing">Someone is typing…</div>}<div ref={end}/></div><form className="room-chat-compose" onSubmit={send}><input value={draft} onChange={onChange} onBlur={()=>sendTyping(false)} placeholder={`Message ${room.name}…`} maxLength={5000}/><button disabled={!draft.trim()||connecting}>Send</button></form>{error&&<p className="room-chat-error">{error}</p>}</section>}
