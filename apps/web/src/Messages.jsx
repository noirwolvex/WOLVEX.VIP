import React, { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';

export default function Messages({ user, profile }) {
  const [people, setPeople] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const { data: followedRows, error: followError } = await supabase
        .from('follows')
        .select('following_id')
        .eq('follower_id', user.id);
      if (followError) throw followError;

      const followedIds = [...new Set((followedRows || []).map((row) => row.following_id))];
      const [{ data: profileRows, error: profileError }, { data: memberships, error: membershipError }] = await Promise.all([
        followedIds.length
          ? supabase.from('profiles').select('id, username, display_name, avatar_url').in('id', followedIds).order('display_name', { ascending: true })
          : Promise.resolve({ data: [], error: null }),
        supabase.from('conversation_members').select('conversation_id, user_id').eq('user_id', user.id),
      ]);
      if (profileError) throw profileError;
      if (membershipError) throw membershipError;
      setPeople(profileRows || []);

      const ids = (memberships || []).map((m) => m.conversation_id);
      if (!ids.length) {
        setConversations([]);
        setLoading(false);
        return;
      }

      const [{ data: convs, error: convError }, { data: memberRows, error: memberError }] = await Promise.all([
        supabase.from('conversations').select('id, updated_at').in('id', ids).order('updated_at', { ascending: false }),
        supabase.from('conversation_members').select('conversation_id, user_id').in('conversation_id', ids),
      ]);
      if (convError) throw convError;
      if (memberError) throw memberError;

      const otherIds = [...new Set((memberRows || []).filter((m) => m.user_id !== user.id).map((m) => m.user_id))];
      const { data: otherProfiles, error: otherProfilesError } = otherIds.length
        ? await supabase.from('profiles').select('id, username, display_name, avatar_url').in('id', otherIds)
        : { data: [], error: null };
      if (otherProfilesError) throw otherProfilesError;

      const byId = Object.fromEntries((otherProfiles || []).map((p) => [p.id, p]));
      const enriched = (convs || []).map((conversation) => {
        const otherId = (memberRows || []).find((m) => m.conversation_id === conversation.id && m.user_id !== user.id)?.user_id;
        return { ...conversation, other: byId[otherId] || null };
      });
      setConversations(enriched);
    } catch (e) {
      console.error('Messages load error:', e);
      setError(e instanceof Error ? e.message : 'Unable to load messages.');
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (conversationId) => {
    const { data, error: loadError } = await supabase
      .from('messages')
      .select('id, conversation_id, sender_id, content, created_at, read_at')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .limit(500);
    if (loadError) {
      setError(loadError.message);
      return;
    }
    setMessages(data || []);
  };

  const openWith = async (person) => {
    setError('');
    try {
      const { data: existing, error: existingError } = await supabase
        .from('conversation_members')
        .select('conversation_id')
        .eq('user_id', user.id);
      if (existingError) throw existingError;

      const ids = (existing || []).map((row) => row.conversation_id);
      if (ids.length) {
        const { data: shared, error: sharedError } = await supabase
          .from('conversation_members')
          .select('conversation_id, user_id')
          .in('conversation_id', ids)
          .eq('user_id', person.id);
        if (sharedError) throw sharedError;
        if (shared?.length) {
          const id = shared[0].conversation_id;
          const conversation = { id, other: person };
          setActiveConversation(conversation);
          await loadMessages(id);
          return;
        }
      }

      const { data: conv, error: convError } = await supabase
        .from('conversations')
        .insert({})
        .select('id, updated_at')
        .single();
      if (convError) throw convError;

      const { error: memberError } = await supabase.from('conversation_members').insert([
        { conversation_id: conv.id, user_id: user.id },
        { conversation_id: conv.id, user_id: person.id },
      ]);
      if (memberError) throw memberError;

      const newConversation = { ...conv, other: person };
      setConversations((prev) => [newConversation, ...prev.filter((c) => c.id !== conv.id)]);
      setActiveConversation(newConversation);
      setMessages([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to start this conversation.');
    }
  };

  useEffect(() => {
    loadData();
  }, [user.id]);

  useEffect(() => {
    if (!activeConversation?.id) return undefined;
    loadMessages(activeConversation.id);
    const channel = supabase
      .channel(`messages:${activeConversation.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${activeConversation.id}` }, (payload) => {
        setMessages((prev) => (prev.some((message) => message.id === payload.new.id) ? prev : [...prev, payload.new]));
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeConversation?.id]);

  const sendMessage = async (e) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content || !activeConversation || sending) return;
    setSending(true);
    setError('');
    const { error: sendError } = await supabase.from('messages').insert({
      conversation_id: activeConversation.id,
      sender_id: user.id,
      content,
    });
    if (sendError) setError(sendError.message);
    else setDraft('');
    setSending(false);
  };

  const currentTitle = activeConversation?.other?.display_name || activeConversation?.other?.username || 'Select a conversation';
  const currentUsername = activeConversation?.other?.username ? `@${activeConversation.other.username}` : '';

  return <section className="messages-page">
    <div className="messages-heading">
      <div>
        <p className="dashboard-kicker">MESSAGES / DIRECT</p>
        <h1>Talk to your <em>people</em>.</h1>
        <p>Message people you follow privately on WOLVEX.</p>
      </div>
    </div>
    {error && <p className="post-error">{error}</p>}
    <div className="messages-layout">
      <aside className="messages-list-panel">
        <div className="messages-panel-title">CONVERSATIONS</div>
        {loading ? <div className="messages-empty">Loading…</div> : conversations.length ? conversations.map((conversation) => <button key={conversation.id} className={`message-person ${activeConversation?.id === conversation.id ? 'active' : ''}`} onClick={() => { setActiveConversation(conversation); loadMessages(conversation.id); }}><div className="message-avatar">{conversation.other?.avatar_url ? <img src={conversation.other.avatar_url} alt=""/> : (conversation.other?.display_name?.[0] || conversation.other?.username?.[0] || 'W').toUpperCase()}</div><div><strong>{conversation.other?.display_name || conversation.other?.username || 'WOLVEX member'}</strong><span>@{conversation.other?.username || 'member'}</span></div></button>) : <div className="messages-empty">No conversations yet.</div>}
        <div className="messages-panel-title people-title">FOLLOWING</div>
        <div className="people-list">{people.length ? people.map((person) => <button key={person.id} className="message-person" onClick={() => openWith(person)}><div className="message-avatar">{person.avatar_url ? <img src={person.avatar_url} alt=""/> : (person.display_name?.[0] || person.username?.[0] || 'W').toUpperCase()}</div><div><strong>{person.display_name || person.username}</strong><span>@{person.username}</span></div><span className="message-start">+</span></button>) : <div className="messages-empty">Follow someone from Explore to message them.</div>}</div>
      </aside>
      <section className="chat-panel">
        <header className="chat-header">{activeConversation ? <><div className="message-avatar large">{activeConversation.other?.avatar_url ? <img src={activeConversation.other.avatar_url} alt=""/> : (currentTitle?.[0] || 'W').toUpperCase()}</div><div><strong>{currentTitle}</strong><span>{currentUsername}</span></div></> : <div><strong>Select a person</strong><span>Choose someone you follow to start a private conversation.</span></div>}</header>
        <div className="chat-messages">{activeConversation ? (messages.length ? messages.map((message) => <div key={message.id} className={`bubble-row ${message.sender_id === user.id ? 'mine' : ''}`}><div className="bubble">{message.content}<time>{new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></div></div>) : <div className="chat-empty">No messages yet. Say hello.</div>) : <div className="chat-empty">Choose someone from Following to begin.</div>}</div>
        <form className="chat-compose" onSubmit={sendMessage}><input value={draft} onChange={(e) => setDraft(e.target.value)} disabled={!activeConversation} placeholder={activeConversation ? 'Write a message…' : 'Select someone first'} maxLength={5000}/><button type="submit" disabled={!activeConversation || !draft.trim() || sending}>{sending ? '…' : 'Send'}</button></form>
      </section>
    </div>
  </section>;
}
