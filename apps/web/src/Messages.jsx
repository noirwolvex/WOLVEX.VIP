import React, { useEffect, useMemo, useState } from 'react';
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
      const [{ data: profileRows, error: profileError }, { data: memberships, error: membershipError }] = await Promise.all([
        supabase.from('profiles').select('id, username, display_name, avatar_url').neq('id', user.id).order('created_at', { ascending: false }).limit(50),
        supabase.from('conversation_members').select('conversation_id, user_id').eq('user_id', user.id),
      ]);
      if (profileError) throw profileError;
      if (membershipError) throw membershipError;
      setPeople(profileRows || []);

      const ids = (memberships || []).map((m) => m.conversation_id);
      if (!ids.length) { setConversations([]); setLoading(false); return; }
      const [{ data: convs, error: convError }, { data: memberRows, error: memberError }] = await Promise.all([
        supabase.from('conversations').select('id, updated_at').in('id', ids).order('updated_at', { ascending: false }),
        supabase.from('conversation_members').select('conversation_id, user_id').in('conversation_id', ids),
      ]);
      if (convError) throw convError;
      if (memberError) throw memberError;
      const otherIds = [...new Set((memberRows || []).filter((m) => m.user_id !== user.id).map((m) => m.user_id))];
      const { data: otherProfiles } = otherIds.length ? await supabase.from('profiles').select('id, username, display_name, avatar_url').in('id', otherIds) : { data: [] };
      const byId = Object.fromEntries((otherProfiles || []).map((p) => [p.id, p]));
      const enriched = (convs || []).map((c) => ({ ...c, other: byId[(memberRows || []).find((m) => m.conversation_id === c.id && m.user_id !== user.id)?.user_id] || null }));
      setConversations(enriched);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load messages.');
    } finally { setLoading(false); }
  };

  const loadMessages = async (conversationId) => {
    const { data, error: e } = await supabase.from('messages').select('id, conversation_id, sender_id, content, created_at, read_at').eq('conversation_id', conversationId).order('created_at', { ascending: true }).limit(500);
    if (e) { setError(e.message); return; }
    setMessages(data || []);
  };

  const openWith = async (person) => {
    const { data: existing } = await supabase.from('conversation_members').select('conversation_id').eq('user_id', user.id);
    const ids = (existing || []).map((x) => x.conversation_id);
    if (ids.length) {
      const { data: shared } = await supabase.from('conversation_members').select('conversation_id, user_id').in('conversation_id', ids).eq('user_id', person.id);
      if (shared?.length) {
        const id = shared[0].conversation_id;
        setActiveConversation({ id, other: person });
        await loadMessages(id);
        return;
      }
    }
    const { data: conv, error: convError } = await supabase.from('conversations').insert({}).select('id, updated_at').single();
    if (convError) { setError(convError.message); return; }
    const { error: memberError } = await supabase.from('conversation_members').insert([{ conversation_id: conv.id, user_id: user.id }, { conversation_id: conv.id, user_id: person.id }]);
    if (memberError) { setError(memberError.message); return; }
    setConversations((prev) => [{ ...conv, other: person }, ...prev]);
    setActiveConversation({ id: conv.id, other: person });
    setMessages([]);
  };

  useEffect(() => { loadData(); }, []);

  useEffect(() => {
    if (!activeConversation?.id) return;
    loadMessages(activeConversation.id);
    const channel = supabase.channel(`messages:${activeConversation.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${activeConversation.id}` }, (payload) => setMessages((prev) => prev.some((m) => m.id === payload.new.id) ? prev : [...prev, payload.new]))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [activeConversation?.id]);

  const sendMessage = async (e) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content || !activeConversation || sending) return;
    setSending(true); setError('');
    const { error: e2 } = await supabase.from('messages').insert({ conversation_id: activeConversation.id, sender_id: user.id, content });
    if (e2) setError(e2.message); else setDraft('');
    setSending(false);
  };

  const currentTitle = activeConversation?.other?.display_name || activeConversation?.other?.username || 'Select a conversation';
  const currentUsername = activeConversation?.other?.username ? `@${activeConversation.other.username}` : '';

  return <section className="messages-page">
    <div className="messages-heading"><div><p className="dashboard-kicker">MESSAGES / DIRECT</p><h1>Talk to your <em>people</em>.</h1><p>Private one-to-one conversations with WOLVEX members.</p></div></div>
    {error && <p className="post-error">{error}</p>}
    <div className="messages-layout">
      <aside className="messages-list-panel">
        <div className="messages-panel-title">CONVERSATIONS</div>
        {loading ? <div className="messages-empty">Loading…</div> : conversations.length ? conversations.map((c) => <button key={c.id} className={`message-person ${activeConversation?.id === c.id ? 'active' : ''}`} onClick={() => setActiveConversation(c)}><div className="message-avatar">{c.other?.avatar_url ? <img src={c.other.avatar_url} alt=""/> : (c.other?.display_name?.[0] || c.other?.username?.[0] || 'W').toUpperCase()}</div><div><strong>{c.other?.display_name || c.other?.username || 'WOLVEX member'}</strong><span>@{c.other?.username || 'member'}</span></div></button>) : <div className="messages-empty">No conversations yet.</div>}
        <div className="messages-panel-title people-title">PEOPLE</div>
        <div className="people-list">{people.slice(0, 20).map((p) => <button key={p.id} className="message-person" onClick={() => openWith(p)}><div className="message-avatar">{p.avatar_url ? <img src={p.avatar_url} alt=""/> : (p.display_name?.[0] || p.username?.[0] || 'W').toUpperCase()}</div><div><strong>{p.display_name || p.username}</strong><span>@{p.username}</span></div><span className="message-start">+</span></button>)}</div>
      </aside>
      <section className="chat-panel">
        <header className="chat-header">{activeConversation ? <><div className="message-avatar large">{activeConversation.other?.avatar_url ? <img src={activeConversation.other.avatar_url} alt=""/> : (currentTitle?.[0] || 'W').toUpperCase()}</div><div><strong>{currentTitle}</strong><span>{currentUsername}</span></div></> : <div><strong>Select a person</strong><span>Start a private conversation</span></div>}</header>
        <div className="chat-messages">{activeConversation ? (messages.length ? messages.map((m) => <div key={m.id} className={`bubble-row ${m.sender_id === user.id ? 'mine' : ''}`}><div className="bubble">{m.content}<time>{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></div></div>) : <div className="chat-empty">No messages yet. Say hello.</div>) : <div className="chat-empty">Choose someone from the left to begin.</div>}</div>
        <form className="chat-compose" onSubmit={sendMessage}><input value={draft} onChange={(e) => setDraft(e.target.value)} disabled={!activeConversation} placeholder={activeConversation ? 'Write a message…' : 'Select a conversation first'} maxLength={5000}/><button type="submit" disabled={!activeConversation || !draft.trim() || sending}>{sending ? '…' : 'Send'}</button></form>
      </section>
    </div>
  </section>;
}
