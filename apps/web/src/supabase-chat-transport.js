import { supabase } from './lib/supabase';

const READY = { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 };
const unique = (xs) => [...new Set((xs || []).filter(Boolean))];

function getScope(url) {
  const parts = new URL(String(url), window.location.href).pathname.split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] !== 'ws') return { kind: 'unknown' };
  if (parts[1] === 'room') return { kind: 'room', roomId: parts[2] || '', section: parts[3] || 'crown', sectionId: null };
  return { kind: 'conversation', conversationId: parts[1] || '' };
}

async function getUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw error || new Error('Authentication required.');
  const u = data.user;
  return { id: u.id, name: u.user_metadata?.full_name || u.user_metadata?.name || u.user_metadata?.preferred_username || u.email || u.id.slice(0, 8) };
}

async function enrich(row, kind) {
  if (!row) return row;
  const id = row.id;
  const prefix = kind === 'room' ? 'room_' : '';
  const [reactions, reads, pin] = await Promise.all([
    supabase.from(`${prefix}message_reactions`).select('message_id,user_id,emoji').eq('message_id', id).order('created_at'),
    supabase.from(`${prefix}message_reads`).select('user_id').eq('message_id', id),
    supabase.from(`${prefix}message_pins`).select('message_id,pinned_by,pinned_at').eq('message_id', id).maybeSingle(),
  ]);
  return { ...row, conversationId: row.conversation_id || row.room_id, reactions: reactions.data || [], readBy: (reads.data || []).map((x) => x.user_id), readCount: (reads.data || []).length, pin: pin.data ? { messageId: pin.data.message_id, pinnedBy: pin.data.pinned_by, pinnedAt: pin.data.pinned_at } : null };
}

class SupabaseChatTransport {
  static CONNECTING = READY.CONNECTING;
  static OPEN = READY.OPEN;
  static CLOSING = READY.CLOSING;
  static CLOSED = READY.CLOSED;

  constructor(url) {
    this.url = String(url);
    this.readyState = READY.CONNECTING;
    this.onopen = null;
    this.onmessage = null;
    this.onerror = null;
    this.onclose = null;
    this.scope = getScope(url);
    this.channel = null;
    this.user = null;
    this.closed = false;
    void this.connect();
  }

  async subscribe(channel) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Supabase Realtime subscription timed out.')), 12000);
      channel.subscribe((status) => {
        if (status === 'SUBSCRIBED') { clearTimeout(timer); resolve(); }
        if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(status)) { clearTimeout(timer); reject(new Error(`Supabase Realtime status: ${status}`)); }
      });
    });
  }

  async connect() {
    try {
      this.user = await getUser();
      if (this.closed || this.scope.kind === 'unknown') return this.fail(1008, 'Unsupported chat endpoint.');
      if (this.scope.kind === 'room') {
        const { data, error } = await supabase.from('room_sections').select('id,slug').eq('room_id', this.scope.roomId).or(`id.eq.${this.scope.section},slug.eq.${this.scope.section}`).limit(1).maybeSingle();
        if (error) throw error;
        this.scope.sectionId = data?.id || this.scope.section;
      }
      const key = this.scope.kind === 'room'
        ? `wolvex-supabase-room-${this.scope.roomId}-${this.scope.sectionId}`
        : `wolvex-supabase-conversation-${this.scope.conversationId}`;
      this.channel = supabase.channel(key, { config: { presence: { key: this.user.id } } });

      this.channel.on('broadcast', { event: 'typing' }, ({ payload }) => this.emit({ type: 'typing', ...(payload || {}) }));
      this.channel.on('presence', { event: 'sync' }, () => this.emitPresence());

      if (this.scope.kind === 'room') {
        const { roomId, sectionId } = this.scope;
        this.channel.on('postgres_changes', { event: '*', schema: 'public', table: 'room_messages', filter: `room_id=eq.${roomId}` }, (p) => {
          const sid = p.new?.section_id || p.old?.section_id;
          if (sid && sid !== sectionId) return;
          void this.handleMessage(p, 'room');
        });
        for (const table of ['room_message_reactions', 'room_message_reads', 'room_message_pins']) this.channel.on('postgres_changes', { event: '*', schema: 'public', table }, (p) => void this.handleAux(p, table, roomId, sectionId));
      } else {
        const id = this.scope.conversationId;
        this.channel.on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` }, (p) => void this.handleMessage(p, 'conversation'));
        for (const table of ['message_reactions', 'message_reads', 'message_pins']) this.channel.on('postgres_changes', { event: '*', schema: 'public', table }, (p) => void this.handleAux(p, table, id));
      }

      await this.subscribe(this.channel);
      await this.channel.track({ userId: this.user.id, userName: this.user.name });
      await this.emitHistory();
      if (this.closed) return;
      this.readyState = READY.OPEN;
      this.onopen?.();
      this.emitPresence();
    } catch (error) {
      this.fail(1006, error instanceof Error ? error.message : 'Unable to connect to Supabase Realtime.');
    }
  }

  emitPresence() {
    if (!this.channel) return;
    const state = this.channel.presenceState();
    const onlineUserIds = unique(Object.values(state).flat().map((x) => x?.userId));
    this.emit({ type: 'presence', onlineUserIds, onlineUsers: onlineUserIds.map((id) => ({ userId: id })) });
  }

  async emitHistory() {
    if (this.scope.kind === 'room') {
      const { data, error } = await supabase.from('room_messages').select('*').eq('room_id', this.scope.roomId).eq('section_id', this.scope.sectionId).order('created_at', { ascending: true }).limit(500);
      if (error) throw error;
      this.emit({ type: 'history', messages: await Promise.all((data || []).map((r) => enrich(r, 'room'))) });
    } else {
      const { data, error } = await supabase.from('messages').select('*').eq('conversation_id', this.scope.conversationId).order('created_at', { ascending: true }).limit(500);
      if (error) throw error;
      this.emit({ type: 'history', messages: await Promise.all((data || []).map((r) => enrich(r, 'conversation'))) });
    }
  }

  async handleMessage(payload, kind) {
    if (payload.eventType === 'DELETE') return this.emit({ type: 'delete', messageId: payload.old?.id });
    const row = await enrich(payload.new, kind);
    if (payload.eventType === 'INSERT') this.emit({ type: 'message', message: row });
    else if (payload.new?.deleted_at) this.emit({ type: 'delete', messageId: row.id, deletedAt: payload.new.deleted_at });
    else if (payload.new?.edited_at) this.emit({ type: 'edit', message: row });
    else this.emit({ type: 'message', message: row });
  }

  async handleAux(payload, table, scopeId, sectionId = null) {
    const messageId = payload.new?.message_id || payload.old?.message_id;
    if (!messageId) return;
    let query = table.startsWith('room_')
      ? supabase.from('room_messages').select('id').eq('id', messageId).eq('room_id', scopeId).eq('section_id', sectionId).maybeSingle()
      : supabase.from('messages').select('id').eq('id', messageId).eq('conversation_id', scopeId).maybeSingle();
    const { data: row } = await query;
    if (!row) return;
    if (table.endsWith('reactions')) {
      const { data } = await supabase.from(table).select('message_id,user_id,emoji').eq('message_id', messageId).order('created_at');
      this.emit({ type: 'reaction', messageId, reactions: data || [] });
    } else if (table.endsWith('reads')) {
      this.emit({ type: 'read', userId: payload.new?.user_id || payload.old?.user_id, readAt: payload.new?.read_at || payload.old?.read_at, messageIds: [messageId] });
    } else {
      this.emit({ type: 'pin', messageId, pin: payload.eventType === 'DELETE' ? null : { messageId, pinnedBy: payload.new?.pinned_by, pinnedAt: payload.new?.pinned_at } });
    }
  }

  async send(raw) {
    if (this.readyState !== READY.OPEN) return;
    const p = typeof raw === 'string' ? JSON.parse(raw) : raw;
    try {
      if (p.type === 'ping') return this.emit({ type: 'pong' });
      if (p.type === 'typing') return void this.channel.send({ type: 'broadcast', event: 'typing', payload: { userId: this.user.id, userName: this.user.name, isTyping: Boolean(p.isTyping) } });
      if (p.type === 'search') return this.search(p.query || '');
      if (this.scope.kind === 'room') return this.sendRoom(p);
      return this.sendConversation(p);
    } catch (error) { this.emit({ type: 'error', message: error instanceof Error ? error.message : 'Supabase chat operation failed.' }); }
  }

  async search(query) {
    const q = query.trim();
    if (!q) return this.emit({ type: 'search', results: [] });
    let request = this.scope.kind === 'room'
      ? supabase.from('room_messages').select('*').eq('room_id', this.scope.roomId).eq('section_id', this.scope.sectionId)
      : supabase.from('messages').select('*').eq('conversation_id', this.scope.conversationId);
    const { data, error } = await request.is('deleted_at', null).ilike('content', `%${q}%`).order('created_at', { ascending: false }).limit(50);
    if (error) throw error;
    this.emit({ type: 'search', results: await Promise.all((data || []).map((r) => enrich(r, this.scope.kind))) });
  }

  async sendConversation(p) {
    const id = this.scope.conversationId;
    if (p.type === 'message') {
      const a = p.attachment || {};
      const { error } = await supabase.from('messages').insert({ id: crypto.randomUUID(), conversation_id: id, sender_id: this.user.id, sender_name: this.user.name, content: p.content || '', reply_to_id: p.replyToId || null, attachment_key: a.key || null, attachment_name: a.name || null, attachment_type: a.type || null, attachment_size: a.size || null });
      if (error) throw error;
    } else if (p.type === 'edit') await supabase.from('messages').update({ content: p.content, edited_at: new Date().toISOString(), deleted_at: null }).eq('id', p.messageId).eq('sender_id', this.user.id);
    else if (p.type === 'delete') await supabase.from('messages').update({ content: '', deleted_at: new Date().toISOString() }).eq('id', p.messageId).eq('sender_id', this.user.id);
    else if (p.type === 'reaction') {
      const { data: existing } = await supabase.from('message_reactions').select('message_id').eq('message_id', p.messageId).eq('user_id', this.user.id).eq('emoji', p.emoji).maybeSingle();
      if (existing) await supabase.from('message_reactions').delete().eq('message_id', p.messageId).eq('user_id', this.user.id).eq('emoji', p.emoji); else await supabase.from('message_reactions').insert({ message_id: p.messageId, user_id: this.user.id, emoji: p.emoji });
    } else if (p.type === 'pin') await supabase.from('message_pins').upsert({ message_id: p.messageId, pinned_by: this.user.id, pinned_at: new Date().toISOString() });
    else if (p.type === 'unpin') await supabase.from('message_pins').delete().eq('message_id', p.messageId).eq('pinned_by', this.user.id);
    else if (p.type === 'read') {
      const ids = unique(p.messageIds);
      if (ids.length) { const readAt = new Date().toISOString(); await supabase.from('message_reads').upsert(ids.map((message_id) => ({ message_id, user_id: this.user.id, read_at: readAt })), { onConflict: 'message_id,user_id' }); await supabase.from('messages').update({ read_at: readAt }).in('id', ids).neq('sender_id', this.user.id); }
    }
  }

  async sendRoom(p) {
    const { roomId, sectionId } = this.scope;
    if (p.type === 'message') {
      const a = p.attachment || {};
      const { error } = await supabase.from('room_messages').insert({ id: crypto.randomUUID(), room_id: roomId, section_id: sectionId, sender_id: this.user.id, sender_name: this.user.name, content: p.content || '', reply_to_id: p.replyToId || null, attachment_key: a.key || null, attachment_name: a.name || null, attachment_type: a.type || null, attachment_size: a.size || null }); if (error) throw error;
    } else if (p.type === 'edit') await supabase.from('room_messages').update({ content: p.content, edited_at: new Date().toISOString(), deleted_at: null }).eq('id', p.messageId).eq('sender_id', this.user.id);
    else if (p.type === 'delete') await supabase.from('room_messages').update({ content: '', deleted_at: new Date().toISOString() }).eq('id', p.messageId).eq('sender_id', this.user.id);
    else if (p.type === 'reaction') {
      const { data: existing } = await supabase.from('room_message_reactions').select('message_id').eq('message_id', p.messageId).eq('user_id', this.user.id).eq('emoji', p.emoji).maybeSingle();
      if (existing) await supabase.from('room_message_reactions').delete().eq('message_id', p.messageId).eq('user_id', this.user.id).eq('emoji', p.emoji); else await supabase.from('room_message_reactions').insert({ message_id: p.messageId, user_id: this.user.id, emoji: p.emoji });
    } else if (p.type === 'pin') await supabase.from('room_message_pins').upsert({ message_id: p.messageId, pinned_by: this.user.id, pinned_at: new Date().toISOString() });
    else if (p.type === 'unpin') await supabase.from('room_message_pins').delete().eq('message_id', p.messageId).eq('pinned_by', this.user.id);
    else if (p.type === 'read') { const ids = unique(p.messageIds); if (ids.length) await supabase.from('room_message_reads').upsert(ids.map((message_id) => ({ message_id, user_id: this.user.id, read_at: new Date().toISOString() })), { onConflict: 'message_id,user_id' }); }
  }

  close(code = 1000, reason = 'closed') {
    if (this.closed) return;
    this.closed = true;
    this.readyState = READY.CLOSING;
    try { void this.channel?.untrack(); } catch {}
    void this.channel?.unsubscribe();
    this.readyState = READY.CLOSED;
    this.onclose?.({ code, reason });
  }

  emit(payload) { if (!this.closed) this.onmessage?.({ data: JSON.stringify(payload) }); }
  fail(code, reason) { this.readyState = READY.CLOSED; this.onerror?.(new Error(reason)); this.onclose?.({ code, reason }); }
}

window.WebSocket = SupabaseChatTransport;
window.__WOLVEX_CHAT_SUPABASE__ = true;
window.__WOLVEX_CHAT_WS_FIXED__ = true;
