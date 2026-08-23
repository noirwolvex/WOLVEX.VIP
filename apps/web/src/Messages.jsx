import React, { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';

const GLOBAL_CONVERSATION_ID = '00000000-0000-0000-0000-000000000001';

const normalize = (row) => ({
  id: row.id,
  conversationId: row.conversation_id,
  senderId: row.sender_id,
  senderName: row.sender_name,
  content: row.content,
  createdAt: row.created_at,
  editedAt: row.edited_at,
  deletedAt: row.deleted_at,
  replyToId: row.reply_to_id,
});

export default function Messages({ user, profile }) {
  const [people, setPeople] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [openingPersonId, setOpeningPersonId] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const { data: follows, error: followError } = await supabase.from('follows').select('following_id').eq('follower_id', user.id);
      if (followError) throw followError;
      const ids = [...new Set((follows || []).map((x) => x.following_id).filter(Boolean))];
      const { data: followedProfiles, error: profilesError } = ids.length
        ? await supabase.from('profiles').select('id,username,display_name,avatar_url').in('id', ids).order('created_at', { ascending: false })
        : { data: [], error: null };
      if (profilesError) throw profilesError;
      setPeople(followedProfiles || []);

      const { data: memberships, error: membershipError } = await supabase.from('conversation_members').select('conversation_id').eq('user_id', user.id);
      if (membershipError) throw membershipError;
      const conversationIds = [...new Set((memberships || []).map((x) => x.conversation_id).filter((id) => id && id !== GLOBAL_CONVERSATION_ID))];
      if (!conversationIds.length) {
        setConversations([]);
        setActiveConversation(null);
        return;
      }

      const [{ data: convs, error: convError }, { data: members, error: membersError }] = await Promise.all([
        supabase.from('conversations').select('id,updated_at').in('id', conversationIds).order('updated_at', { ascending: false }),
        supabase.from('conversation_members').select('conversation_id,user_id').in('conversation_id', conversationIds),
      ]);
      if (convError) throw convError;
      if (membersError) throw membersError;
      const otherIds = [...new Set((members || []).filter((x) => x.user_id !== user.id).map((x) => x.user_id))];
      const { data: otherProfiles, error: otherError } = otherIds.length
        ? await supabase.from('profiles').select('id,username,display_name,avatar_url').in('id', otherIds)
        : { data: [], error: null };
      if (otherError) throw otherError;
      const byId = Object.fromEntries((otherProfiles || []).map((p) => [p.id, p]));

      // A private conversation is unique per other user in this UI.
      // If old/duplicate rows exist, keep only the newest conversation for each person.
      const seenPeople = new Set();
      const mapped = (convs || []).map((conversation) => {
        const otherMember = (members || []).find((m) => m.conversation_id === conversation.id && m.user_id !== user.id);
        return { ...conversation, other: otherMember ? byId[otherMember.user_id] || null : null };
      }).filter((x) => {
        const otherId = x.other?.id;
        if (!otherId || seenPeople.has(otherId)) return false;
        seenPeople.add(otherId);
        return true;
      });

      setConversations(mapped);
      if (activeConversation && !mapped.some((x) => x.id === activeConversation.id)) setActiveConversation(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load private conversations.');
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (conversationId) => {
    setConnecting(true);
    setError('');
    try {
      const { data, error: queryError } = await supabase.from('messages').select('*').eq('conversation_id', conversationId).order('created_at', { ascending: true }).limit(500);
      if (queryError) throw queryError;
      setMessages((data || []).map(normalize));
    } catch (err) {
      setMessages([]);
      setError(err instanceof Error ? err.message : 'Unable to load messages.');
    } finally {
      setConnecting(false);
    }
  };

  useEffect(() => { void loadData(); }, [user.id]);

  useEffect(() => {
    if (!activeConversation?.id) {
      setMessages([]);
      return undefined;
    }
    void loadMessages(activeConversation.id);
    const channel = supabase.channel(`private-chat-${activeConversation.id}-${user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${activeConversation.id}` }, (payload) => {
        const next = normalize(payload.new);
        setMessages((prev) => prev.some((m) => m.id === next.id) ? prev : [...prev, next]);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `conversation_id=eq.${activeConversation.id}` }, (payload) => {
        const next = normalize(payload.new);
        setMessages((prev) => prev.map((m) => m.id === next.id ? next : m));
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [activeConversation?.id, user.id]);

  const openWith = async (person) => {
    if (!person?.id || openingPersonId) return;
    setError('');

    // Never create another conversation if one is already present for this person.
    const existing = conversations.find((conversation) => conversation.other?.id === person.id);
    if (existing) {
      setActiveConversation(existing);
      return;
    }

    setOpeningPersonId(person.id);
    try {
      const { data: conversationId, error: rpcError } = await supabase.rpc('create_direct_conversation', { target_user_id: person.id });
      if (rpcError) throw rpcError;
      if (!conversationId || conversationId === GLOBAL_CONVERSATION_ID) throw new Error('Unable to create private conversation.');

      const item = { id: conversationId, updated_at: new Date().toISOString(), other: person };
      setConversations((prev) => {
        const alreadyThere = prev.find((conversation) => conversation.other?.id === person.id || conversation.id === conversationId);
        if (alreadyThere) return prev;
        return [item, ...prev];
      });
      setActiveConversation(item);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create private conversation.');
    } finally {
      setOpeningPersonId(null);
    }
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    const content = draft.trim();
    if (!content || !activeConversation || sending) return;
    setSending(true);
    setError('');
    try {
      const { data, error: rpcError } = await supabase.rpc('send_chat_message', {
        p_conversation_id: activeConversation.id,
        p_content: content,
        p_reply_to_id: null,
        p_attachment_key: null,
        p_attachment_name: null,
        p_attachment_type: null,
        p_attachment_size: null,
      });
      if (rpcError) throw rpcError;
      if (data) {
        const next = normalize(Array.isArray(data) ? data[0] : data);
        if (next?.id) setMessages((prev) => prev.some((m) => m.id === next.id) ? prev : [...prev, next]);
      }
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const title = activeConversation?.other?.display_name || activeConversation?.other?.username || 'Select a conversation';
  const username = activeConversation?.other?.username ? `@${activeConversation.other.username}` : '';
  const status = connecting ? 'CONNECTING' : activeConversation ? 'LIVE' : 'OFFLINE';

  return (
    <section className="messages-page">
      <div className="messages-heading"><div><p className="dashboard-kicker">MESSAGES / DIRECT</p><h1>Talk to your <em>people</em>.</h1><p>Private conversations powered by Supabase.</p></div><div className="messages-heading-badge" aria-hidden="true"><span className="mh-dot" /><span className="mh-label">ENCRYPTED</span><span className="mh-sep" /><span className="mh-label">LIVE</span></div></div>
      {error && <p className="post-error">{error}</p>}
      <div className="messages-layout">
        <aside className="messages-list-panel" aria-label="Direct message contacts">
          <div className="messages-panel-title"><span>CONVERSATIONS</span><b>{conversations.length}</b></div>
          {loading ? <div className="messages-empty">Loading…</div> : conversations.length ? conversations.map((conversation) => (
            <button key={conversation.id} type="button" className={`message-person ${activeConversation?.id === conversation.id ? 'active' : ''}`} onClick={() => setActiveConversation(conversation)}>
              <div className="message-avatar">{conversation.other?.avatar_url ? <img src={conversation.other.avatar_url} alt="" /> : (conversation.other?.display_name?.[0] || conversation.other?.username?.[0] || 'W').toUpperCase()}</div>
              <div><strong>{conversation.other?.display_name || conversation.other?.username || 'WOLVEX member'}</strong><span>@{conversation.other?.username || 'member'}</span></div>
            </button>
          )) : <div className="messages-empty">No private conversations yet.</div>}
          <div className="messages-panel-title people-title"><span>FOLLOWING</span><b>{people.length}</b></div>
          <div className="people-list">{people.length ? people.map((person) => {
            const isOpen = conversations.some((conversation) => conversation.other?.id === person.id);
            const isOpening = openingPersonId === person.id;
            return (
              <button key={person.id} type="button" className="message-person" onClick={() => openWith(person)} disabled={isOpening}>
                <div className="message-avatar">{person.avatar_url ? <img src={person.avatar_url} alt="" /> : (person.display_name?.[0] || person.username?.[0] || 'W').toUpperCase()}</div>
                <div><strong>{person.display_name || person.username}</strong><span>@{person.username || 'member'}</span></div><span className={`message-start ${isOpen ? 'message-opened' : ''}`}>{isOpening ? '…' : isOpen ? '✓' : '+'}</span>
              </button>
            );
          }) : <div className="messages-empty">Follow someone in Explore first.</div>}</div>
        </aside>
        <section className="chat-panel">
          <header className="chat-header">{activeConversation ? <><div className="message-avatar large">{activeConversation.other?.avatar_url ? <img src={activeConversation.other.avatar_url} alt="" /> : (title?.[0] || 'W').toUpperCase()}</div><div><strong>{title}</strong><span>{username}</span></div><span className={`chat-status ${status === 'LIVE' ? 'online' : ''}`}>{status}</span></> : <div><strong>Select a person</strong></div>}</header>
          <div className="chat-messages" role="log" aria-live="polite" aria-label="Private conversation">{activeConversation ? messages.length ? messages.map((message, index) => {
            const mine = message.senderId === user.id;
            const deleted = !!message.deletedAt;
            return (
              <article key={message.id} className={`chat-message ${mine ? 'mine' : ''}`} style={{ '--i': index }}>
                {!mine && <div className="chat-message-avatar" aria-hidden="true">{activeConversation.other?.avatar_url ? <img src={activeConversation.other.avatar_url} alt="" /> : (title?.[0] || 'W').toUpperCase()}</div>}
                <div className={`chat-message-content ${deleted ? 'is-deleted' : ''}`}><p>{deleted ? 'Message deleted' : message.content}</p><time>{new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></div>
              </article>
            );
          }) : <div className="messages-empty chat-empty"><span className="chat-empty-orb" aria-hidden="true" /><span className="chat-empty-text">No messages yet — say hello.</span></div> : <div className="messages-empty chat-empty"><span className="chat-empty-orb" aria-hidden="true" /><span className="chat-empty-text">Select a conversation to begin.</span></div>}</div>
          {activeConversation && <form className="chat-compose" onSubmit={sendMessage}><input id="private-chat-input" name="private-chat-input" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={`Message ${title}…`} maxLength={5000} autoComplete="off"/><button aria-label={sending ? 'Sending message' : 'Send message'} disabled={!draft.trim() || connecting || sending} type="submit"><span>{sending ? 'Sending…' : 'Send'}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 4 16 8-16 8 3.2-7.1L14 12l-6.8-.9L4 4Z" /></svg></button></form>}
        </section>
      </div>
    </section>
  );
}
