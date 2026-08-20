import { supabase } from './lib/supabase';

const NativeReady = { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 };
const GLOBAL_CONVERSATION_ID = '00000000-0000-0000-0000-000000000001';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const unique = (items) => [...new Set(items.filter(Boolean))];

function parseScope(rawUrl) {
  const url = new URL(String(rawUrl), window.location.href);
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] !== 'ws') return { kind: 'unknown' };
  if (parts[1] === 'room') return { kind: 'room', roomId: parts[2] || '', section: parts[3] || 'crown' };
  return { kind: 'conversation', conversationId: parts[1] || '' };
}

async function getUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw error || new Error('Authentication required.');
  const name = data.user.user_metadata?.full_name || data.user.user_metadata?.name || data.user.user_metadata?.preferred_username || data.user.email || data.user.id.slice(0, 8);
  return { id: data.user.id, name };
}

async function hydrateMessage(row, kind) {
  if (!row) return row;
  const id = row.id;
  if (kind === 'room') {
    const [{ data: reactions }, { data: reads }, { data: pin }] = await Promise.all([
      supabase.from('room_message_reactions').select('message_id,user_id,emoji').eq('message_id', id).order('created_at'),
      supabase.from('room_message_reads').select('user_id').eq('message_id', id),
      supabase.from('room_message_pins').select('message_id,pinned_by,pinned_at').eq('message_id', id).maybeSingle(),
    ]);
    return { ...row, conversationId: row.room_id, reactions: reactions || [], readBy: (reads || []).map((x) => x.user_id), readCount: (reads || []).length, pin: pin ? { messageId: pin.message_id, pinnedBy: pin.pinned_by, pinnedAt: pin.pinned_at } : null };
  }
  const [{ data: reactions }, { data: reads }, { data: pin }] = await Promise.all([
    supabase.from('message_reactions').select('message_id,user_id,emoji').eq('message_id', id).order('created_at'),
    supabase.from('message_reads').select('user_id').eq('message_id', id),
    supabase.from('message_pins').select('message_id,pinned_by,pinned_at').eq('message_id', id).maybeSingle(),
  ]);
  return { ...row, reactions: reactions || [], readBy: (reads || []).map((x) => x.user_id), readCount: (reads || []).length, pin: pin ? { messageId: pin.message_id, pinnedBy: pin.pinned_by, pinnedAt: pin.pinned_at } : null };
}

class SupabaseChatWebSocket {
  static CONNECTING = NativeReady.CONNECTING;
  static OPEN = NativeReady.OPEN;
  static CLOSING = NativeReady.CLOSING;
  static CLOSED = NativeReady.CLOSED;

  constructor(url) {
    this.url = String(url);
    this.readyState = NativeReady.CONNECTING;
    this.onopen = null;
    this.onmessage = null;
    this.onerror = null;
    this.onclose = null;
    this._channel = null;
    this._user = null;
    this._scope = parseScope(url);
    this._closed = false;
    this._connect();
  }

  async _connect() {
    try {
      this._user = await getUser();
      if (this._closed || this._scope.kind === 'unknown') return this._fail(1008, 'Unsupported chat endpoint');
      const key = this._scope.kind === 'room'
        ? `wolvex-supabase-room-${this._scope.roomId}-${this._scope.section}`
        : `wolvex-supabase-conversation-${this._scope.conversationId}`;
      this._channel = supabase.channel(key, { config: { presence: { key: this._user.id } } });

      this._channel.on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (!this._closed) this._emit({ type: 'typing', ...payload });
      });
      this._channel.on('presence', { event: 'sync' }, () => {
        const state = this._channel.presenceState();
        const onlineUserIds = unique(Object.values(state).flat().map((item) => item?.userId));
        if (!this._closed) this._emit({ type: 'presence', onlineUserIds, onlineUsers: onlineUserIds.map((userId) => ({ userId })) });
      });

      if (this._scope.kind === 'room') {
        const roomId = this._scope.roomId;
        const section = this._scope.section;
        this._channel.on('postgres_changes', { event: '*', schema: 'public', table: 'room_messages', filter: `room_id=eq.${roomId}` }, async (payload) => {
          if (payload.new?.section_id && payload.new.section_id !== section && payload.old?.section_id !== section) return;
          await this._handleDbMessage(payload, 'room');
        });
        this._channel.on('postgres_changes', { event: '*', schema: 'public', table: 'room_message_reactions' }, async (payload) => {
          if (payload.new?.message_id || payload.old?.message_id) {
            const id = payload.new?.message_id || payload.old?.message_id;
            const row = await this._findRoomMessage(id, roomId, section);
            if (row) this._emit({ type: 'reaction', messageId: id, reactions: await this._getRoomReactions(id) });
          }
        });
        this._channel.on('postgres_changes', { event: '*', schema: 'public', table: 'room_message_reads' }, (payload) => {
          const id = payload.new?.message_id || payload.old?.message_id;
          if (id) this._emit({ type: 'read', userId: payload.new?.user_id || payload.old?.user_id, readAt: payload.new?.read_at || payload.old?.read_at, messageIds: [id] });
        });
        this._channel.on('postgres_changes', { event: '*', schema: 'public', table: 'room_message_pins' }, (payload) => {
          const id = payload.new?.message_id || payload.old?.message_id;
          if (id) this._emit({ type: 'pin', messageId: id, pin: payload.eventType === 'DELETE' ? null : { messageId: id, pinnedBy: payload.new?.pinned_by, pinnedAt: payload.new?.pinned_at } });
        });
      } else {
        const conversationId = this._scope.conversationId;
        this._channel.on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` }, async (payload) => this._handleDbMessage(payload, 'conversation'));
        for (const table of ['message_reactions', 'message_reads', 'message_pins']) {
          this._channel.on('postgres_changes', { event: '*', schema: 'public', table }, async (payload) => {
            const id = payload.new?.message_id || payload.old?.message_id;
            if (!id) return;
            const row = await this._findConversationMessage(id, conversationId);
            if (!row) return;
            if (table === 'message_reactions') this._emit({ type: 'reaction', messageId: id, reactions: await this._getConversationReactions(id) });
            else if (table === 'message_reads') this._emit({ type: 'read', userId: payload.new?.user_id || payload.old?.user_id, readAt: payload.new?.read_at || payload.old?.read_at, messageIds: [id] });
            else this._emit({ type: 'pin', messageId: id, pin: payload.eventType === 'DELETE' ? null : { messageId: id, pinnedBy: payload.new?.pinned_by, pinnedAt: payload.new?.pinned_at } });
          });
        }
      }

      const status = await this._channel.subscribe();
      if (status !== 'SUBSCRIBED') return this._fail(1006, `Supabase Realtime status: ${status}`);
      await this._channel.track({ userId: this._user.id, userName: this._user.name });
      await this._emitHistory();
      this.readyState = NativeReady.OPEN;
      this._emitOpen();
    } catch (error) {
      this._fail(1006, error instanceof Error ? error.message : 'Unable to connect to Supabase Realtime');
    }
  }

  async _emitHistory() {
    if (this._scope.kind === 'room') {
      const { data, error } = await supabase.from('room_messages').select('*').eq('room_id', this._scope.roomId).eq('section_id', this._scope.section).order('created_at', { ascending: true }).limit(500);
      if (error) throw error;
      const messages = await Promise.all((data || []).map((row) => hydrateMessage(row, 'room')));
      this._emit({ type: 'history', messages });
    } else {
      const { data, error } = await supabase.from('messages').select('*').eq('conversation_id', this._scope.conversationId).order('created_at', { ascending: true }).limit(500);
      if (error) throw error;
      const messages = await Promise.all((data || []).map((row) => hydrateMessage(row, 'conversation')));
      this._emit({ type: 'history', messages });
    }
  }

  async _handleDbMessage(payload, kind) {
    if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
      const row = await hydrateMessage(payload.new, kind);
      if (payload.eventType === 'INSERT') this._emit({ type: 'message', message: row });
      else if (payload.new.deleted_at) this._emit({ type: 'delete', messageId: row.id, deletedAt: row.deleted_at });
      else if (payload.new.edited_at) this._emit({ type: 'edit', message: row });
      else this._emit({ type: 'message', message: row });
    } else if (payload.eventType === 'DELETE') {
      this._emit({ type: 'delete', messageId: payload.old?.id });
    }
  }

  async _findConversationMessage(id, conversationId) {
    const { data } = await supabase.from('messages').select('*').eq('id', id).eq('conversation_id', conversationId).maybeSingle();
    return data;
  }
  async _findRoomMessage(id, roomId, section) {
    const { data } = await supabase.from('room_messages').select('*').eq('id', id).eq('room_id', roomId).eq('section_id', section).maybeSingle();
    return data;
  }
  async _getConversationReactions(id) {
    const { data } = await supabase.from('message_reactions').select('message_id,user_id,emoji').eq('message_id', id).order('created_at');
    return data || [];
  }
  async _getRoomReactions(id) {
    const { data } = await supabase.from('room_message_reactions').select('message_id,user_id,emoji').eq('message_id', id).order('created_at');
    return data || [];
  }
  async _sendQuerySearch(query) {
    const q = query.trim();
    if (!q) return this._emit({ type: 'search', results: [] });
    if (this._scope.kind === 'room') {
      const { data } = await supabase.from('room_messages').select('*').eq('room_id', this._scope.roomId).eq('section_id', this._scope.section).is('deleted_at', null).ilike('content', `%${q}%`).order('created_at', { ascending: false }).limit(50);
      return this._emit({ type: 'search', results: await Promise.all((data || []).map((row) => hydrateMessage(row, 'room'))) });
    }
    const { data } = await supabase.from('messages').select('*').eq('conversation_id', this._scope.conversationId).is('deleted_at', null).ilike('content', `%${q}%`).order('created_at', { ascending: false }).limit(50);
    this._emit({ type: 'search', results: await Promise.all((data || []).map((row) => hydrateMessage(row, 'conversation'))) });
  }

  async send(raw) {
    if (this.readyState !== NativeReady.OPEN) return;
    const payload = typeof raw === 'string' ? JSON.parse(raw) : raw;
    try {
      if (payload.type === 'ping') return this._emit({ type: 'pong' });
      if (payload.type === 'typing') {
        await this._channel.send({ type: 'broadcast', event: 'typing', payload: { userId: this._user.id, userName: this._user.name, isTyping: Boolean(payload.isTyping) } });
        return;
      }
      if (payload.type === 'search') return this._sendQuerySearch(payload.query || '');
      if (this._scope.kind === 'room') return this._sendRoom(payload);
      return this._sendConversation(payload);
    } catch (error) {
      this._emit({ type: 'error', message: error instanceof Error ? error.message : 'Supabase chat operation failed.' });
    }
  }

  async _sendConversation(payload) {
    const conversationId = this._scope.conversationId;
    if (payload.type === 'message') {
      const attachment = payload.attachment || {};
      const { error } = await supabase.from('messages').insert({ id: crypto.randomUUID(), conversation_id: conversationId, sender_id: this._user.id, sender_name: this._user.name, content: payload.content || '', reply_to_id: payload.replyToId || null, attachment_key: attachment.key || null, attachment_name: attachment.name || null, attachment_type: attachment.type || null, attachment_size: attachment.size || null });
      if (error) throw error;
    } else if (payload.type === 'edit') {
      const { error } = await supabase.from('messages').update({ content: payload.content, edited_at: new Date().toISOString(), deleted_at: null }).eq('id', payload.messageId).eq('sender_id', this._user.id); if (error) throw error;
    } else if (payload.type === 'delete') {
      const { error } = await supabase.from('messages').update({ deleted_at: new Date().toISOString(), content: '' }).eq('id', payload.messageId).eq('sender_id', this._user.id); if (error) throw error;
    } else if (payload.type === 'reaction') {
      const { data: existing } = await supabase.from('message_reactions').select('message_id').eq('message_id', payload.messageId).eq('user_id', this._user.id).eq('emoji', payload.emoji).maybeSingle();
      if (existing) await supabase.from('message_reactions').delete().eq('message_id', payload.messageId).eq('user_id', this._user.id).eq('emoji', payload.emoji);
      else await supabase.from('message_reactions').insert({ message_id: payload.messageId, user_id: this._user.id, emoji: payload.emoji });
    } else if (payload.type === 'pin') {
      await supabase.from('message_pins').upsert({ message_id: payload.messageId, pinned_by: this._user.id, pinned_at: new Date().toISOString() });
    } else if (payload.type === 'unpin') {
      await supabase.from('message_pins').delete().eq('message_id', payload.messageId).eq('pinned_by', this._user.id);
    } else if (payload.type === 'read') {
      const ids = unique(payload.messageIds || []);
      if (ids.length) await supabase.from('message_reads').upsert(ids.map((message_id) => ({ message_id, user_id: this._user.id, read_at: new Date().toISOString() })), { onConflict: 'message_id,user_id' });
      if (ids.length) await supabase.from('messages').update({ read_at: new Date().toISOString() }).in('id', ids).neq('sender_id', this._user.id);
    }
  }

  async _sendRoom(payload) {
    const roomId = this._scope.roomId;
    const sectionId = this._scope.section;
    if (payload.type === 'message') {
      const attachment = payload.attachment || {};
      const { error } = await supabase.from('room_messages').insert({ id: crypto.randomUUID(), room_id: roomId, section_id: sectionId, sender_id: this._user.id, sender_name: this._user.name, content: payload.content || '', reply_to_id: payload.replyToId || null, attachment_key: attachment.key || null, attachment_name: attachment.name || null, attachment_type: attachment.type || null, attachment_size: attachment.size || null }); if (error) throw error;
    } else if (payload.type === 'edit') {
      const { error } = await supabase.from('room_messages').update({ content: payload.content, edited_at: new Date().toISOString(), deleted_at: null }).eq('id', payload.messageId).eq('sender_id', this._user.id); if (error) throw error;
    } else if (payload.type === 'delete') {
      const { error } = await supabase.from('room_messages').update({ deleted_at: new Date().toISOString(), content: '' }).eq('id', payload.messageId).eq('sender_id', this._user.id); if (error) throw error;
    } else if (payload.type === 'reaction') {
      const { data: existing } = await supabase.from('room_message_reactions').select('message_id').eq('message_id', payload.messageId).eq('user_id', this._user.id).eq('emoji', payload.emoji).maybeSingle();
      if (existing) await supabase.from('room_message_reactions').delete().eq('message_id', payload.messageId).eq('user_id', this._user.id).eq('emoji', payload.emoji); else await supabase.from('room_message_reactions').insert({ message_id: payload.messageId, user_id: this._user.id, emoji: payload.emoji });
    } else if (payload.type === 'pin') {
      await supabase.from('room_message_pins').upsert({ message_id: payload.messageId, pinned_by: this._user.id, pinned_at: new Date().toISOString() });
    } else if (payload.type === 'unpin') {
      await supabase.from('room_message_pins').delete().eq('message_id', payload.messageId).eq('pinned_by', this._user.id);
    } else if (payload.type === 'read') {
      const ids = unique(payload.messageIds || []); if (ids.length) await supabase.from('room_message_reads').upsert(ids.map((message_id) => ({ message_id, user_id: this._user.id, read_at: new Date().toISOString() })), { onConflict: 'message_id,user_id' });
    }
  }

  close(code = 1000, reason = 'closed') {
    if (this._closed) return;
    this._closed = true;
    this.readyState = NativeReady.CLOSING;
    try { this._channel?.untrack(); } catch {}
    void this._channel?.unsubscribe();
    this.readyState = NativeReady.CLOSED;
    this.onclose?.({ code, reason });
  }

  _emit(payload) {
    try { this.onmessage?.({ data: JSON.stringify(payload) }); } catch {}
  }
  _emitOpen() { try { this.onopen?.(); } catch {} }
  _fail(code, reason) { this.readyState = NativeReady.CLOSED; try { this.onerror?.(new Error(reason)); } catch {} try { this.onclose?.({ code, reason }); } catch {} }
}

window.WebSocket = SupabaseChatWebSocket;
window.__WOLVEX_CHAT_WS_FIXED__ = true;
window.__WOLVEX_CHAT_SUPABASE__ = true;
