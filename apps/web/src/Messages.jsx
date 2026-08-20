import React, { useEffect, useRef, useState } from 'react';
import { supabase } from './lib/supabase';

const CHAT_URL = (import.meta.env.VITE_CHAT_URL || 'wss://chat.wolvex-vip.workers.dev').replace(/\/$/, '');
const CHAT_HTTP_URL = CHAT_URL.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:');
const GLOBAL_CONVERSATION_ID = '00000000-0000-0000-0000-000000000001';
const MAX_FILE_SIZE = 25 * 1024 * 1024;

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
  const [lastReadAt, setLastReadAt] = useState(null);
  const wsRef = useRef(null);
  const typingTimerRef = useRef(null);
  const objectUrlsRef = useRef(new Set());

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const { data: follows, error: followError } = await supabase.from('follows').select('following_id').eq('follower_id', user.id);
      if (followError) throw followError;
      const followedIds = [...new Set((follows || []).map((row) => row.following_id).filter(Boolean))];
      const { data: followedProfiles, error: profileError } = followedIds.length
        ? await supabase.from('profiles').select('id, username, display_name, avatar_url').in('id', followedIds).order('created_at', { ascending: false })
        : { data: [], error: null };
      if (profileError) throw profileError;
      setPeople(followedProfiles || []);

      const { data: memberships, error: membershipError } = await supabase.from('conversation_members').select('conversation_id').eq('user_id', user.id);
      if (membershipError) throw membershipError;
      const conversationIds = [...new Set((memberships || []).map((row) => row.conversation_id).filter((id) => id && id !== GLOBAL_CONVERSATION_ID))];
      if (!conversationIds.length) {
        setConversations([]);
        setActiveConversation(null);
        setLoading(false);
        return;
      }

      const [{ data: convs, error: convError }, { data: memberRows, error: memberError }] = await Promise.all([
        supabase.from('conversations').select('id, updated_at').in('id', conversationIds).order('updated_at', { ascending: false }),
        supabase.from('conversation_members').select('conversation_id, user_id').in('conversation_id', conversationIds),
      ]);
      if (convError) throw convError;
      if (memberError) throw memberError;
      const otherIds = [...new Set((memberRows || []).filter((row) => row.user_id !== user.id).map((row) => row.user_id).filter(Boolean))];
      const { data: otherProfiles, error: otherProfileError } = otherIds.length
        ? await supabase.from('profiles').select('id, username, display_name, avatar_url').in('id', otherIds)
        : { data: [], error: null };
      if (otherProfileError) throw otherProfileError;
      const byId = Object.fromEntries((otherProfiles || []).map((p) => [p.id, p]));
      const next = (convs || []).map((conversation) => {
        const otherMember = (memberRows || []).find((row) => row.conversation_id === conversation.id && row.user_id !== user.id);
        return { ...conversation, other: otherMember ? byId[otherMember.user_id] || null : null };
      }).filter((conversation) => conversation.other);
      setConversations(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load messages.');
      setPeople([]);
      setConversations([]);
    } finally {
      setLoading(false);
    }
  };

  const getSessionToken = async () => {
    const { data, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    const token = data.session?.access_token;
    if (!token) throw new Error('Your session has expired. Please sign in again.');
    return token;
  };

  const loadAttachmentUrl = async (message) => {
    if (!message.attachmentKey || attachmentUrls[message.id]) return;
    try {
      const token = await getSessionToken();
      const response = await fetch(`${CHAT_HTTP_URL}/media/${encodeURIComponent(message.conversationId)}/${message.attachmentKey.split('/').map(encodeURIComponent).join('/')}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Unable to load attachment.');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      objectUrlsRef.current.add(url);
      setAttachmentUrls((prev) => ({ ...prev, [message.id]: url }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load attachment.');
    }
  };

  const connectChat = async (conversation) => {
    if (!conversation || conversation.id === GLOBAL_CONVERSATION_ID) return;
    if (wsRef.current) wsRef.current.close();
    setConnecting(true);
    setError('');
    setMessages([]);
    setIsOtherOnline(false);
    setOtherTyping(false);
    setLastReadAt(null);
    try {
      const accessToken = await getSessionToken();
      const base = CHAT_URL.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:').replace(/\/$/, '');
      const socket = new WebSocket(`${base}/ws/${encodeURIComponent(conversation.id)}`, [`wolvex-bearer.${accessToken}`]);
      wsRef.current = socket;
      socket.onopen = () => {
        setConnecting(false);
        setError('');
      };
      socket.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === 'history') {
            const history = payload.messages || [];
            setMessages(history);
            history.filter((m) => m.attachmentKey).forEach(loadAttachmentUrl);
            const unread = history.filter((m) => m.senderId !== user.id && !m.readAt).map((m) => m.id);
            if (unread.length && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'read', messageIds: unread }));
          } else if (payload.type === 'message' && payload.message) {
            setMessages((prev) => prev.some((m) => m.id === payload.message.id) ? prev : [...prev, payload.message]);
            if (payload.message.attachmentKey) loadAttachmentUrl(payload.message);
            if (payload.message.senderId !== user.id && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'read', messageIds: [payload.message.id] }));
          } else if (payload.type === 'presence') {
            setIsOtherOnline((payload.onlineUserIds || []).includes(conversation.other?.id));
          } else if (payload.type === 'typing' && payload.userId === conversation.other?.id) {
            setOtherTyping(Boolean(payload.isTyping));
          } else if (payload.type === 'read') {
            setMessages((prev) => prev.map((m) => payload.messageIds?.length && !payload.messageIds.includes(m.id) ? m : (m.senderId === user.id ? { ...m, readAt: payload.readAt } : m)));
            if (payload.userId === conversation.other?.id) setLastReadAt(payload.readAt);
          } else if (payload.type === 'error') {
            setError(payload.message || 'Chat error.');
          }
        } catch {
          setError('Received an invalid chat response.');
        }
      };
      socket.onerror = () => {
        setConnecting(false);
        setError('Unable to connect to WOLVEX Cloud Chat.');
      };
      socket.onclose = (event) => {
        setConnecting(false);
        setIsOtherOnline(false);
        setOtherTyping(false);
        if (event.code !== 1000 && event.code !== 1001) setError('Chat connection closed. Please try again.');
      };
    } catch (err) {
      setConnecting(false);
      setError(err instanceof Error ? err.message : 'Unable to connect to chat.');
    }
  };

  const openWith = async (person) => {
    setError('');
    const { data: conversationId, error: rpcError } = await supabase.rpc('create_direct_conversation', { target_user_id: person.id });
    if (rpcError) {
      setError(rpcError.message || 'Unable to start this conversation.');
      return;
    }
    if (!conversationId || conversationId === GLOBAL_CONVERSATION_ID) {
      setError('Unable to create a private conversation.');
      return;
    }
    const item = { id: conversationId, updated_at: new Date().toISOString(), other: person };
    setActiveConversation(item);
    setConversations((prev) => [item, ...prev.filter((entry) => entry.id !== conversationId && entry.id !== GLOBAL_CONVERSATION_ID)]);
  };

  useEffect(() => {
    loadData();
    return () => {
      if (wsRef.current) wsRef.current.close();
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      for (const url of objectUrlsRef.current) URL.revokeObjectURL(url);
      objectUrlsRef.current.clear();
    };
  }, [user.id]);

  useEffect(() => {
    if (!activeConversation?.id || activeConversation.id === GLOBAL_CONVERSATION_ID) return undefined;
    connectChat(activeConversation);
    return () => {
      if (wsRef.current) {
        wsRef.current.close(1000, 'conversation changed');
        wsRef.current = null;
      }
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, [activeConversation?.id]);

  const sendTyping = (isTyping) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify({ type: 'typing', isTyping }));
  };

  const onDraftChange = (event) => {
    const value = event.target.value;
    setDraft(value);
    sendTyping(Boolean(value.trim()));
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => sendTyping(false), 900);
  };

  const uploadFile = async () => {
    if (!selectedFile || !activeConversation) return null;
    if (selectedFile.size > MAX_FILE_SIZE) throw new Error('Maximum attachment size is 25 MB.');
    setUploading(true);
    try {
      const token = await getSessionToken();
      const form = new FormData();
      form.append('file', selectedFile);
      const response = await fetch(`${CHAT_HTTP_URL}/media/${encodeURIComponent(activeConversation.id)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Upload failed.');
      return result;
    } finally {
      setUploading(false);
    }
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    const content = draft.trim();
    if ((!content && !selectedFile) || !activeConversation || sending || uploading) return;
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      setError('Chat is not connected.');
      return;
    }
    setSending(true);
    setError('');
    try {
      sendTyping(false);
      const attachment = selectedFile ? await uploadFile() : undefined;
      wsRef.current.send(JSON.stringify({ type: 'message', content, ...(attachment ? { attachment } : {}) }));
      setDraft('');
      setSelectedFile(null);
      const input = document.getElementById('chat-file-input');
      if (input) input.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const currentTitle = activeConversation?.other?.display_name || activeConversation?.other?.username || 'Select a conversation';
  const currentUsername = activeConversation?.other?.username ? `@${activeConversation.other.username}` : '';

  const renderAttachment = (message) => {
    if (!message.attachmentKey) return null;
    const url = attachmentUrls[message.id];
    if (!url) return <div className="chat-attachment-loading">Loading {message.attachmentName || 'file'}…</div>;
    if (message.attachmentType?.startsWith('image/')) return <img className="chat-attachment-image" src={url} alt={message.attachmentName || 'Attachment'} loading="lazy" />;
    if (message.attachmentType?.startsWith('video/')) return <video className="chat-attachment-video" src={url} controls playsInline preload="metadata" />;
    return <a className="chat-attachment-file" href={url} download={message.attachmentName || 'download'}>📎 {message.attachmentName || 'Download file'}</a>;
  };

  return (
    <section className="messages-page">
      <div className="messages-heading"><div><p className="dashboard-kicker">MESSAGES / DIRECT</p><h1>Talk to your <em>people</em>.</h1><p>Private realtime conversations powered by WOLVEX Cloud.</p></div></div>
      {error && <p className="post-error">{error}</p>}
      <div className="messages-layout">
        <aside className="messages-list-panel">
          <div className="messages-panel-title">CONVERSATIONS</div>
          {loading ? <div className="messages-empty">Loading…</div> : conversations.length ? conversations.map((conversation) => <button key={conversation.id} className={`message-person ${activeConversation?.id === conversation.id ? 'active' : ''}`} onClick={() => setActiveConversation(conversation)} type="button"><div className="message-avatar">{conversation.other?.avatar_url ? <img src={conversation.other.avatar_url} alt="" /> : (conversation.other?.display_name?.[0] || conversation.other?.username?.[0] || 'W').toUpperCase()}</div><div><strong>{conversation.other?.display_name || conversation.other?.username || 'WOLVEX member'}</strong><span>@{conversation.other?.username || 'member'}</span></div></button>) : <div className="messages-empty">No private conversations yet.</div>}
          <div className="messages-panel-title people-title">FOLLOWING</div>
          <div className="people-list">{!loading && !people.length && <div className="messages-empty">Follow someone in Explore first.</div>}{people.map((person) => <button key={person.id} className="message-person" onClick={() => openWith(person)} type="button"><div className="message-avatar">{person.avatar_url ? <img src={person.avatar_url} alt="" /> : (person.display_name?.[0] || person.username?.[0] || 'W').toUpperCase()}</div><div><strong>{person.display_name || person.username}</strong><span>@{person.username || 'member'}</span></div><span className="message-start">+</span></button>)}</div>
        </aside>
        <section className="chat-panel">
          <header className="chat-header">{activeConversation ? <><div className="message-avatar large">{activeConversation.other?.avatar_url ? <img src={activeConversation.other.avatar_url} alt="" /> : (currentTitle?.[0] || 'W').toUpperCase()}</div><div><strong>{currentTitle}</strong><span>{otherTyping ? 'Typing…' : isOtherOnline ? 'Online' : currentUsername}</span></div><span className={`chat-status ${isOtherOnline ? 'online' : ''}`}>{connecting ? 'CONNECTING' : wsRef.current?.readyState === WebSocket.OPEN ? 'LIVE' : 'OFFLINE'}</span></> : <div><strong>Select a person</strong><span>Start a private conversation</span></div>}</header>
          <div className="chat-messages">{activeConversation ? (messages.length ? messages.map((message) => <div key={message.id} className={`bubble-row ${message.senderId === user.id ? 'mine' : ''}`}><div className="bubble">{message.content && <div>{message.deletedAt ? 'Message deleted' : message.content}</div>}{renderAttachment(message)}<time>{new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>{message.senderId === user.id && <small className="message-receipt">{message.readAt ? 'Seen' : 'Sent'}</small>}</div></div>) : <div className="chat-empty">No messages yet. Say hello.</div>) : <div className="chat-empty">Choose someone from the left to begin.</div>}{otherTyping && <div className="typing-indicator">Typing<span>•••</span></div>}</div>
          <form className="chat-compose" onSubmit={sendMessage}>
            {selectedFile && <div className="selected-chat-file"><span>{selectedFile.name}</span><button type="button" onClick={() => { setSelectedFile(null); const input = document.getElementById('chat-file-input'); if (input) input.value = ''; }}>Remove</button></div>}
            <label className="chat-attach-button" htmlFor="chat-file-input" title="Attach image, video or file">＋</label>
            <input id="chat-file-input" hidden type="file" accept="image/*,video/*,.pdf,.doc,.docx,.txt,.zip,.rar,.7z" onChange={(event) => setSelectedFile(event.target.files?.[0] || null)} disabled={!activeConversation || connecting || uploading} />
            <input value={draft} onChange={onDraftChange} onBlur={() => sendTyping(false)} disabled={!activeConversation || connecting || uploading} placeholder={activeConversation ? 'Write a message…' : 'Select a conversation first'} maxLength={5000} />
            <button type="submit" disabled={!activeConversation || connecting || (!draft.trim() && !selectedFile) || sending || uploading}>{uploading ? 'Uploading…' : sending ? '…' : 'Send'}</button>
          </form>
        </section>
      </div>
    </section>
  );
}
