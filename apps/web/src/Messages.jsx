import React, { useEffect, useRef, useState } from 'react';
import { supabase } from './lib/supabase';

const GLOBAL_CONVERSATION_ID = '00000000-0000-0000-0000-000000000001';
const MAX_FILE_SIZE = 25 * 1024 * 1024;

const avatarLetter = (person) => (person?.display_name?.[0] || person?.username?.[0] || 'W').toUpperCase();

export default function Messages({ user }) {
  const [people, setPeople] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [attachmentUrls, setAttachmentUrls] = useState({});
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [isOtherOnline, setIsOtherOnline] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const wsRef = useRef(null);
  const typingTimerRef = useRef(null);
  const objectUrlsRef = useRef(new Set());

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [{ data: follows, error: followError }, { data: memberships, error: memberError }] = await Promise.all([
        supabase.from('follows').select('following_id').eq('follower_id', user.id),
        supabase.from('conversation_members').select('conversation_id').eq('user_id', user.id),
      ]);
      if (followError) throw followError;
      if (memberError) throw memberError;

      const followedIds = [...new Set((follows || []).map((x) => x.following_id).filter(Boolean))];
      const privateIds = [...new Set((memberships || []).map((x) => x.conversation_id).filter((id) => id && id !== GLOBAL_CONVERSATION_ID))];

      const [profilesResult, conversationsResult, membersResult] = await Promise.all([
        followedIds.length ? supabase.from('profiles').select('id,username,display_name,avatar_url').in('id', followedIds).order('created_at', { ascending: false }) : Promise.resolve({ data: [], error: null }),
        privateIds.length ? supabase.from('conversations').select('id,updated_at').in('id', privateIds).order('updated_at', { ascending: false }) : Promise.resolve({ data: [], error: null }),
        privateIds.length ? supabase.from('conversation_members').select('conversation_id,user_id').in('conversation_id', privateIds) : Promise.resolve({ data: [], error: null }),
      ]);
      if (profilesResult.error) throw profilesResult.error;
      if (conversationsResult.error) throw conversationsResult.error;
      if (membersResult.error) throw membersResult.error;

      setPeople(profilesResult.data || []);
      const otherIds = [...new Set((membersResult.data || []).filter((x) => x.user_id !== user.id).map((x) => x.user_id))];
      const { data: others, error: othersError } = otherIds.length ? await supabase.from('profiles').select('id,username,display_name,avatar_url').in('id', otherIds) : { data: [], error: null };
      if (othersError) throw othersError;
      const byId = Object.fromEntries((others || []).map((p) => [p.id, p]));
      setConversations((conversationsResult.data || []).map((conversation) => {
        const member = (membersResult.data || []).find((x) => x.conversation_id === conversation.id && x.user_id !== user.id);
        return member ? { ...conversation, other: byId[member.user_id] || null } : null;
      }).filter(Boolean));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load messages.');
    } finally {
      setLoading(false);
    }
  };

  const openWith = async (person) => {
    setError('');
    const { data: conversationId, error: rpcError } = await supabase.rpc('create_direct_conversation', { target_user_id: person.id });
    if (rpcError) return setError(rpcError.message || 'Unable to start this conversation.');
    if (!conversationId || conversationId === GLOBAL_CONVERSATION_ID) return setError('Unable to create a private conversation.');
    const item = { id: conversationId, updated_at: new Date().toISOString(), other: person };
    setConversations((prev) => [item, ...prev.filter((x) => x.id !== conversationId)]);
    setActiveConversation(item);
  };

  const getObjectUrl = async (message) => {
    if (!message.attachment_key || attachmentUrls[message.id]) return;
    const { data, error: downloadError } = await supabase.storage.from('chat-media').download(message.attachment_key);
    if (downloadError) return setError(downloadError.message);
    const url = URL.createObjectURL(data);
    objectUrlsRef.current.add(url);
    setAttachmentUrls((prev) => ({ ...prev, [message.id]: url }));
  };

  useEffect(() => { void loadData(); return () => { if (wsRef.current) wsRef.current.close(1000, 'unmount'); for (const url of objectUrlsRef.current) URL.revokeObjectURL(url); objectUrlsRef.current.clear(); }; }, [user.id]);

  useEffect(() => {
    if (!activeConversation?.id || activeConversation.id === GLOBAL_CONVERSATION_ID) return undefined;
    setConnecting(true);
    setError('');
    const socket = new WebSocket(`supabase://chat/ws/${encodeURIComponent(activeConversation.id)}`);
    wsRef.current = socket;
    socket.onopen = () => setConnecting(false);
    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === 'history') { setMessages(payload.messages || []); (payload.messages || []).filter((m) => m.attachment_key).forEach(getObjectUrl); }
        else if (payload.type === 'message' && payload.message) { setMessages((prev) => prev.some((m) => m.id === payload.message.id) ? prev : [...prev, payload.message]); if (payload.message.attachment_key) void getObjectUrl(payload.message); }
        else if (payload.type === 'edit' && payload.message) setMessages((prev) => prev.map((m) => m.id === payload.message.id ? payload.message : m));
        else if (payload.type === 'delete') setMessages((prev) => prev.map((m) => m.id === payload.messageId ? { ...m, deleted_at: payload.deletedAt, content: '' } : m));
        else if (payload.type === 'presence') setIsOtherOnline((payload.onlineUserIds || []).includes(activeConversation.other?.id));
        else if (payload.type === 'typing' && payload.userId === activeConversation.other?.id) setOtherTyping(Boolean(payload.isTyping));
        else if (payload.type === 'read') setMessages((prev) => prev.map((m) => payload.messageIds?.includes(m.id) ? { ...m, read_at: payload.readAt } : m));
        else if (payload.type === 'reaction' || payload.type === 'pin') setMessages((prev) => prev.map((m) => m.id === payload.messageId ? { ...m, reactions: payload.reactions || m.reactions, pin: payload.pin ?? m.pin } : m));
        else if (payload.type === 'error') setError(payload.message || 'Chat error.');
      } catch { setError('Received an invalid chat response.'); }
    };
    socket.onerror = () => { setConnecting(false); setError('Unable to connect to Supabase Chat.'); };
    socket.onclose = (event) => { setConnecting(false); setIsOtherOnline(false); setOtherTyping(false); if (event.code !== 1000 && event.code !== 1001) setError('Chat connection closed.'); };
    return () => { socket.close(1000, 'conversation changed'); wsRef.current = null; };
  }, [activeConversation?.id]);

  const sendTyping = (isTyping) => { if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify({ type: 'typing', isTyping })); };
  const onDraftChange = (event) => { const value = event.target.value; setDraft(value); sendTyping(Boolean(value.trim())); if (typingTimerRef.current) clearTimeout(typingTimerRef.current); typingTimerRef.current = setTimeout(() => sendTyping(false), 900); };

  const uploadFile = async () => {
    if (!selectedFile) return null;
    if (selectedFile.size > MAX_FILE_SIZE) throw new Error('Maximum attachment size is 25 MB.');
    setUploading(true);
    try {
      const path = `${user.id}/${crypto.randomUUID()}-${selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { error: uploadError } = await supabase.storage.from('chat-media').upload(path, selectedFile, { contentType: selectedFile.type || 'application/octet-stream', upsert: false });
      if (uploadError) throw uploadError;
      return { key: path, name: selectedFile.name, type: selectedFile.type || 'application/octet-stream', size: selectedFile.size };
    } finally { setUploading(false); }
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    const content = draft.trim();
    if ((!content && !selectedFile) || !activeConversation || sending || uploading) return;
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return setError('Supabase Chat is not connected.');
    setSending(true); setError('');
    try {
      sendTyping(false);
      const attachment = selectedFile ? await uploadFile() : null;
      wsRef.current.send(JSON.stringify({ type: 'message', content, ...(attachment ? { attachment } : {}) }));
      setDraft(''); setSelectedFile(null); const input = document.getElementById('chat-file-input'); if (input) input.value = '';
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to send message.'); } finally { setSending(false); }
  };

  const sendAction = (payload) => { if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify(payload)); };
  const currentTitle = activeConversation?.other?.display_name || activeConversation?.other?.username || 'Select a conversation';

  return <section className="messages-page">
    <div className="messages-heading"><div><p className="dashboard-kicker">MESSAGES / DIRECT</p><h1>Talk to your <em>people</em>.</h1><p>Private realtime conversations powered by Supabase.</p></div></div>
    {error && <p className="post-error">{error}</p>}
    <div className="messages-layout">
      <aside className="messages-list-panel">
        <div className="messages-panel-title">CONVERSATIONS</div>
        {loading ? <div className="messages-empty">Loading…</div> : conversations.length ? conversations.map((conversation) => <button key={conversation.id} className={`message-person ${activeConversation?.id === conversation.id ? 'active' : ''}`} onClick={() => setActiveConversation(conversation)} type="button"><div className="message-avatar">{conversation.other?.avatar_url ? <img src={conversation.other.avatar_url} alt="" /> : avatarLetter(conversation.other)}</div><div><strong>{conversation.other?.display_name || conversation.other?.username || 'WOLVEX member'}</strong><span>@{conversation.other?.username || 'member'}</span></div></button>) : <div className="messages-empty">No private conversations yet.</div>}
        <div className="messages-panel-title people-title">FOLLOWING</div>
        <div className="people-list">{!loading && !people.length && <div className="messages-empty">Follow someone in Explore first.</div>}{people.map((person) => <button key={person.id} className="message-person" onClick={() => openWith(person)} type="button"><div className="message-avatar">{person.avatar_url ? <img src={person.avatar_url} alt="" /> : avatarLetter(person)}</div><div><strong>{person.display_name || person.username}</strong><span>@{person.username || 'member'}</span></div><span className="message-start">+</span></button>)}</div>
      </aside>
      <section className="chat-panel">
        <header className="chat-header">{activeConversation ? <><div className="message-avatar large">{activeConversation.other?.avatar_url ? <img src={activeConversation.other.avatar_url} alt="" /> : avatarLetter(activeConversation.other)}</div><div><strong>{currentTitle}</strong><span>{otherTyping ? 'Typing…' : isOtherOnline ? 'Online' : `@${activeConversation.other?.username || 'member'}`}</span></div><span className={`chat-status ${isOtherOnline ? 'online' : ''}`}>{connecting ? 'CONNECTING' : wsRef.current?.readyState === WebSocket.OPEN ? 'LIVE' : 'OFFLINE'}</span></> : <div><strong>Select a person</strong><span>Choose a conversation to start.</span></div>}</header>
        <div className="chat-messages">{activeConversation ? (messages.length ? messages.map((message) => { const mine = message.sender_id === user.id || message.senderId === user.id; const deleted = message.deleted_at || message.deletedAt; return <article key={message.id} className={`chat-message ${mine ? 'mine' : ''}`}><div className="chat-message-meta"><strong>{message.sender_name || message.senderName || (mine ? 'You' : 'Member')}</strong><time>{message.created_at ? new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}{message.edited_at ? ' · edited' : ''}</time></div><div className="chat-message-body">{deleted ? 'Message deleted' : message.content}{message.attachment_key && attachmentUrls[message.id] && (message.attachment_type || '').startsWith('image/') && <img src={attachmentUrls[message.id]} className="chat-attachment-image" alt={message.attachment_name || 'Attachment'} />}{message.attachment_key && attachmentUrls[message.id] && (message.attachment_type || '').startsWith('video/') && <video src={attachmentUrls[message.id]} className="chat-attachment-video" controls playsInline />}{message.attachment_key && !attachmentUrls[message.id] && <span className="chat-attachment-loading">Loading {message.attachment_name || 'file'}…</span>}</div><div className="chat-message-actions"><button type="button" onClick={() => sendAction({ type: 'reaction', messageId: message.id, emoji: '❤️' })}>❤️</button>{mine && !deleted && <><button type="button" onClick={() => sendAction({ type: 'edit', messageId: message.id, content: window.prompt('Edit message', message.content) || message.content })}>Edit</button><button type="button" onClick={() => sendAction({ type: 'delete', messageId: message.id })}>Delete</button></>}{mine && <button type="button" onClick={() => sendAction({ type: message.pin ? 'unpin' : 'pin', messageId: message.id })}>{message.pin ? 'Unpin' : 'Pin'}</button>}</div></article>; }) : <div className="messages-empty">No messages yet. Start the conversation.</div>) : <div className="messages-empty">Select a person from the left.</div>}</div>
        {activeConversation && <form className="chat-compose" onSubmit={sendMessage}><input value={draft} onChange={onDraftChange} onBlur={() => sendTyping(false)} placeholder="Write a message…" maxLength={5000} /><input id="chat-file-input" type="file" hidden onChange={(event) => setSelectedFile(event.target.files?.[0] || null)} /><button type="button" onClick={() => document.getElementById('chat-file-input')?.click()}>＋</button><button type="submit" disabled={!draft.trim() && !selectedFile || sending || uploading}>Send</button></form>}
      </section>
    </div>
  </section>;
}
