import React, { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';

export default function Messages({ user }) {
  const [people, setPeople] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const loadPeopleAndConversations = async () => {
    setLoading(true);
    setError('');
    try {
      const { data: follows, error: followError } = await supabase
        .from('follows')
        .select('following_id')
        .eq('follower_id', user.id);
      if (followError) throw followError;

      const followedIds = [...new Set((follows || []).map((row) => row.following_id).filter(Boolean))];
      if (followedIds.length) {
        const { data: followedProfiles, error: profileError } = await supabase
          .from('profiles')
          .select('id, username, display_name, avatar_url')
          .in('id', followedIds)
          .order('created_at', { ascending: false });
        if (profileError) throw profileError;
        setPeople(followedProfiles || []);
      } else {
        setPeople([]);
      }

      const { data: memberships, error: membershipError } = await supabase
        .from('conversation_members')
        .select('conversation_id')
        .eq('user_id', user.id);
      if (membershipError) throw membershipError;

      const conversationIds = [...new Set((memberships || []).map((row) => row.conversation_id).filter(Boolean))];
      if (!conversationIds.length) {
        setConversations([]);
        setLoading(false);
        return;
      }

      const [{ data: convs, error: convError }, { data: memberRows, error: memberError }] = await Promise.all([
        supabase.from('conversations').select('id, updated_at').in('id', conversationIds).order('updated_at', { ascending: false }),
        supabase.from('conversation_members').select('conversation_id, user_id').in('conversation_id', conversationIds),
      ]);
      if (convError) throw convError;
      if (memberError) throw memberError;

      const otherIds = [...new Set((memberRows || [])
        .filter((row) => row.user_id !== user.id)
        .map((row) => row.user_id)
        .filter(Boolean))];
      const { data: otherProfiles, error: otherProfileError } = otherIds.length
        ? await supabase.from('profiles').select('id, username, display_name, avatar_url').in('id', otherIds)
        : { data: [], error: null };
      if (otherProfileError) throw otherProfileError;

      const byId = Object.fromEntries((otherProfiles || []).map((p) => [p.id, p]));
      const enriched = (convs || []).map((conversation) => {
        const otherMember = (memberRows || []).find(
          (row) => row.conversation_id === conversation.id && row.user_id !== user.id,
        );
        return { ...conversation, other: otherMember ? byId[otherMember.user_id] || null : null };
      });
      setConversations(enriched);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load messages.');
      setPeople([]);
      setConversations([]);
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (conversationId) => {
    setError('');
    const { data, error: messageError } = await supabase
      .from('messages')
      .select('id, conversation_id, sender_id, content, created_at, read_at')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .limit(500);
    if (messageError) {
      setError(messageError.message);
      return;
    }
    setMessages(data || []);
  };

  const openWith = async (person) => {
    setError('');
    const { data: conversationId, error: rpcError } = await supabase.rpc('create_direct_conversation', {
      target_user_id: person.id,
    });
    if (rpcError) {
      setError(rpcError.message || 'Unable to start this conversation.');
      return;
    }

    const conversation = { id: conversationId, updated_at: new Date().toISOString(), other: person };
    setActiveConversation(conversation);
    setConversations((prev) => {
      const withoutDuplicate = prev.filter((item) => item.id !== conversationId);
      return [conversation, ...withoutDuplicate];
    });
    await loadMessages(conversationId);
  };

  useEffect(() => {
    loadPeopleAndConversations();
  }, [user.id]);

  useEffect(() => {
    if (!activeConversation?.id) return undefined;
    loadMessages(activeConversation.id);
    const channel = supabase
      .channel(`messages:${activeConversation.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${activeConversation.id}`,
        },
        (payload) => {
          setMessages((prev) => (prev.some((message) => message.id === payload.new.id) ? prev : [...prev, payload.new]));
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeConversation?.id]);

  const sendMessage = async (event) => {
    event.preventDefault();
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

  return (
    <section className="messages-page">
      <div className="messages-heading">
        <div>
          <p className="dashboard-kicker">MESSAGES / DIRECT</p>
          <h1>Talk to your <em>people</em>.</h1>
          <p>Private one-to-one conversations with the people you follow on WOLVEX.</p>
        </div>
      </div>
      {error && <p className="post-error">{error}</p>}
      <div className="messages-layout">
        <aside className="messages-list-panel">
          <div className="messages-panel-title">CONVERSATIONS</div>
          {loading ? (
            <div className="messages-empty">Loading…</div>
          ) : conversations.length ? (
            conversations.map((conversation) => (
              <button
                key={conversation.id}
                className={`message-person ${activeConversation?.id === conversation.id ? 'active' : ''}`}
                onClick={() => { setActiveConversation(conversation); loadMessages(conversation.id); }}
                type="button"
              >
                <div className="message-avatar">
                  {conversation.other?.avatar_url ? <img src={conversation.other.avatar_url} alt="" /> : (conversation.other?.display_name?.[0] || conversation.other?.username?.[0] || 'W').toUpperCase()}
                </div>
                <div>
                  <strong>{conversation.other?.display_name || conversation.other?.username || 'WOLVEX member'}</strong>
                  <span>@{conversation.other?.username || 'member'}</span>
                </div>
              </button>
            ))
          ) : (
            <div className="messages-empty">No conversations yet.</div>
          )}

          <div className="messages-panel-title people-title">FOLLOWING</div>
          <div className="people-list">
            {!loading && !people.length && <div className="messages-empty">Follow someone in Explore first.</div>}
            {people.map((person) => (
              <button key={person.id} className="message-person" onClick={() => openWith(person)} type="button">
                <div className="message-avatar">
                  {person.avatar_url ? <img src={person.avatar_url} alt="" /> : (person.display_name?.[0] || person.username?.[0] || 'W').toUpperCase()}
                </div>
                <div>
                  <strong>{person.display_name || person.username}</strong>
                  <span>@{person.username}</span>
                </div>
                <span className="message-start">+</span>
              </button>
            ))}
          </div>
        </aside>

        <section className="chat-panel">
          <header className="chat-header">
            {activeConversation ? (
              <>
                <div className="message-avatar large">
                  {activeConversation.other?.avatar_url ? <img src={activeConversation.other.avatar_url} alt="" /> : (currentTitle?.[0] || 'W').toUpperCase()}
                </div>
                <div><strong>{currentTitle}</strong><span>{currentUsername}</span></div>
              </>
            ) : (
              <div><strong>Select a person</strong><span>Start a private conversation</span></div>
            )}
          </header>

          <div className="chat-messages">
            {activeConversation ? (
              messages.length ? messages.map((message) => (
                <div key={message.id} className={`bubble-row ${message.sender_id === user.id ? 'mine' : ''}`}>
                  <div className="bubble">
                    {message.content}
                    <time>{new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
                  </div>
                </div>
              )) : <div className="chat-empty">No messages yet. Say hello.</div>
            ) : <div className="chat-empty">Choose someone from the left to begin.</div>}
          </div>

          <form className="chat-compose" onSubmit={sendMessage}>
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={!activeConversation}
              placeholder={activeConversation ? 'Write a message…' : 'Select a conversation first'}
              maxLength={5000}
            />
            <button type="submit" disabled={!activeConversation || !draft.trim() || sending}>{sending ? '…' : 'Send'}</button>
          </form>
        </section>
      </div>
    </section>
  );
}
