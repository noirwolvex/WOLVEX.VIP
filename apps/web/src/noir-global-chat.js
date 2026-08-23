import { supabase } from './lib/supabase';
import './noir-global-chat.css';

const GLOBAL_CONVERSATION_ID='00000000-0000-0000-0000-000000000001';
const VISIBLE_FACES=5;
const STICK_THRESHOLD=140;
let mountedPage=null,host=null,channel=null,messages=[];
const safe=(v='')=>String(v??'');
const isMine=(m,u)=>m?.senderId===u?.id;
const initial=n=>safe(n).trim()[0]?.toUpperCase()||'W';
const formatTime=v=>new Date(v).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
const normalize=r=>({id:r.id,senderId:r.sender_id,senderName:r.sender_name,content:r.content,createdAt:r.created_at,deletedAt:r.deleted_at,editedAt:r.edited_at});
function close(){if(channel){void supabase.removeChannel(channel);channel=null;}mountedPage=null;host=null;messages=[];}
function setStatus(t,tone='idle'){const b=host?.querySelector('[data-global-chat-status]');if(b){b.textContent=t;b.dataset.tone=tone;}}
function setNote(t=''){const n=host?.querySelector('[data-global-chat-note]');if(!n)return;n.textContent=t;n.hidden=!t;}

function render(user){
  const body=host?.querySelector('[data-global-chat-body]');if(!body)return;
  // Follow the newest message only when the reader is already at the bottom, so
  // reading back through the room is never yanked away by an arrival.
  const stick=!body.dataset.ready||body.scrollHeight-body.scrollTop-body.clientHeight<STICK_THRESHOLD;
  body.replaceChildren();
  if(!messages.length){
    const empty=document.createElement('div');empty.className='noir-global-empty';
    const headline=document.createElement('strong');headline.textContent='Nothing said here yet.';
    const hint=document.createElement('span');hint.textContent='Say the first thing.';
    empty.append(headline,hint);body.appendChild(empty);body.dataset.ready='1';return;
  }
  for(const m of messages){
    const mine=isMine(m,user);
    const row=document.createElement('article');row.className=`noir-global-message${mine?' mine':''}`;
    const avatar=document.createElement('div');avatar.className='noir-global-avatar';
    avatar.setAttribute('aria-hidden','true');avatar.textContent=initial(m.senderName);
    const main=document.createElement('div');main.className='noir-global-message-main';
    const meta=document.createElement('div');meta.className='noir-global-message-meta';
    const name=document.createElement('strong');name.textContent=mine?'You':safe(m.senderName)||'WOLVEX member';
    const time=document.createElement('time');time.dateTime=safe(m.createdAt);time.textContent=formatTime(m.createdAt);
    meta.append(name,time);
    const content=document.createElement('p');
    if(m.deletedAt)content.className='removed';
    content.textContent=m.deletedAt?'Message removed':safe(m.content);
    main.append(meta,content);row.append(avatar,main);body.appendChild(row);
  }
  if(stick)body.scrollTop=body.scrollHeight;
  body.dataset.ready='1';
}

function renderPresence(people=[],selfId=null){
  const count=host?.querySelector('[data-global-online]');
  const faces=host?.querySelector('[data-global-presence-faces]');
  if(count)count.textContent=people.length?String(people.length):'—';
  if(!faces)return;
  faces.replaceChildren();
  const ordered=[...people].sort((a,b)=>(b.id===selfId)-(a.id===selfId));
  for(const p of ordered.slice(0,VISIBLE_FACES)){
    const tile=document.createElement('span');
    tile.className=`noir-global-face${p.id===selfId?' you':''}`;
    tile.title=p.id===selfId?'You':p.name;
    tile.textContent=initial(p.name);
    faces.appendChild(tile);
  }
  const hidden=ordered.length-VISIBLE_FACES;
  if(hidden>0){
    const more=document.createElement('span');more.className='noir-global-face more';
    more.title=`${hidden} more here now`;more.textContent=`+${hidden}`;
    faces.appendChild(more);
  }
}

async function loadHistory(user){
  const {data,error}=await supabase.from('messages').select('*').eq('conversation_id',GLOBAL_CONVERSATION_ID).order('created_at',{ascending:true}).limit(500);
  if(error){setStatus('Live','live');setNote('Earlier messages did not load. Reload the page to try again.');return;}
  messages=(data||[]).map(normalize);
  render(user);
}

async function connect(user){
  try{
    setStatus('Connecting','connecting');
    channel=supabase.channel(`global-chat-${GLOBAL_CONVERSATION_ID}`,{config:{presence:{key:user.id}}})
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:`conversation_id=eq.${GLOBAL_CONVERSATION_ID}`},({new:r})=>{const m=normalize(r);if(!messages.some(x=>x.id===m.id)){messages=[...messages,m];render(user)}})
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'messages',filter:`conversation_id=eq.${GLOBAL_CONVERSATION_ID}`},({new:r})=>{const m=normalize(r);messages=messages.map(x=>x.id===m.id?m:x);render(user)})
      .on('presence',{event:'sync'},()=>{
        const state=channel.presenceState();
        const seen=new Map();
        for(const entry of Object.values(state).flat()){
          if(!entry?.userId||seen.has(entry.userId))continue;
          seen.set(entry.userId,{id:entry.userId,name:safe(entry.userName)||'Member'});
        }
        renderPresence([...seen.values()],user.id);
      });
    await new Promise((resolve,reject)=>channel.subscribe(s=>{if(s==='SUBSCRIBED')resolve();else if(s==='CHANNEL_ERROR'||s==='TIMED_OUT')reject(new Error(`Supabase Realtime: ${s}`))}));
    await channel.track({userId:user.id,userName:user.user_metadata?.full_name||user.email||'Member'});
    setStatus('Live','live');setNote('');
    await loadHistory(user);
  }catch(e){
    setStatus('Offline','error');
    setNote('The room went offline. Reload the page to rejoin.');
  }
}

async function mount(page){if(page===mountedPage&&host?.isConnected)return;const {data,error}=await supabase.auth.getSession();if(error||!data.session)return;const user=data.session.user;const grid=page.querySelector('.noir-wolvex-grid');if(!grid)return;
  // Keep exactly one Global Chat instance. Never remove/recreate it from the mutation observer.
  const existing=page.querySelector('.noir-global-chat[data-noir-global-chat]');
  if(existing){mountedPage=page;host=existing;if(!channel)void connect(user);return;}
  page.querySelectorAll('.noir-global-chat').forEach(el=>{if(!el.dataset.noirGlobalChat)el.remove();});
  const section=document.createElement('section');section.className='noir-global-chat';section.dataset.noirGlobalChat='true';
  section.innerHTML=`<div class="noir-global-head"><div class="noir-global-head-titles"><p class="dashboard-kicker">NOIR / COMMUNITY</p><h2>Global Chat</h2><p>One room, shared by everyone signed in to WOLVEX.</p></div><div class="noir-global-head-status"><span class="noir-global-live-dot"></span><span class="noir-global-status" data-global-chat-status>Connecting</span></div></div><div class="noir-global-presence"><span class="noir-global-presence-label">Here now</span><div class="noir-global-presence-faces" data-global-presence-faces></div><span class="noir-global-presence-count" data-global-online>&mdash;</span></div><div class="noir-global-shell"><div class="noir-global-body" data-global-chat-body role="log" aria-live="polite" aria-relevant="additions" aria-label="Global Chat messages"></div><p class="noir-global-note" data-global-chat-note hidden></p><form class="noir-global-compose" data-global-compose><input id="global-chat-input" name="global-chat-input" data-global-input maxlength="5000" autocomplete="off" aria-label="Message the room" placeholder="Say something to the room"/><button type="submit">Send</button></form></div>`;
  const form=section.querySelector('[data-global-compose]'),input=section.querySelector('[data-global-input]');
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const content=input.value.trim();
    if(!content||!channel)return;
    setStatus('Sending','connecting');
    const {data,error:rpcError}=await supabase.rpc('send_chat_message',{p_conversation_id:GLOBAL_CONVERSATION_ID,p_content:content,p_reply_to_id:null,p_attachment_key:null,p_attachment_name:null,p_attachment_type:null,p_attachment_size:null});
    if(rpcError){setStatus('Live','live');setNote('That message did not send. Check your connection and try again.');return;}
    const row=Array.isArray(data)?data[0]:data;
    const message=row?normalize(row):{id:crypto.randomUUID(),senderId:user.id,senderName:user.user_metadata?.full_name||user.email||'Member',content,createdAt:new Date().toISOString(),deletedAt:null,editedAt:null};
    if(!messages.some(x=>x.id===message.id)){messages=[...messages,message];render(user);}
    input.value='';setStatus('Live','live');setNote('');
  });
  page.appendChild(section);mountedPage=page;host=section;render(user);await connect(user);}
function sync(){const page=document.querySelector('.noir-wolvex-page');if(!page){if(mountedPage)close();return;}if(page===mountedPage&&host?.isConnected)return;void mount(page)}
const observer=new MutationObserver(()=>{const page=document.querySelector('.noir-wolvex-page');if(page!==mountedPage)sync();});observer.observe(document.body,{childList:true,subtree:true});void sync();
