import { supabase } from './lib/supabase';

const ROUTE = '#/email';
let busy = false;

function active(){ return location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`); }
async function sessionUser(){ const { data, error } = await supabase.auth.getSession(); if (error) throw error; return data.session?.user || null; }
async function selectedMessage(id){ const { data, error } = await supabase.from('wolvex_mail_messages').select('id,sender_id,recipient_id,sender_starred,recipient_starred').eq('id', id).maybeSingle(); if (error) throw error; if (!data) throw new Error('MESSAGE NOT FOUND'); return data; }
async function updateAction(action){
  if (!active() || busy) return;
  const button = document.querySelector('.wem-mail.selected[data-mail-id]');
  const messageId = button?.dataset.mailId;
  if (!messageId) throw new Error('NO MESSAGE SELECTED');
  const user = await sessionUser();
  if (!user) throw new Error('NOT AUTHENTICATED');
  const mail = await selectedMessage(messageId);
  const mine = mail.sender_id === user.id;
  const ownerColumn = mine ? 'sender_id' : 'recipient_id';
  let values;
  if (action === 'star') values = mine ? { sender_starred: !mail.sender_starred } : { recipient_starred: !mail.recipient_starred };
  else if (action === 'archive') values = mine ? { sender_archived: true, sender_deleted: false } : { recipient_archived: true, recipient_deleted: false };
  else if (action === 'delete') values = mine ? { sender_deleted: true, sender_archived: false } : { recipient_deleted: true, recipient_archived: false };
  else return;
  const { data, error } = await supabase.from('wolvex_mail_messages').update(values).eq('id', messageId).eq(ownerColumn, user.id).select('id').maybeSingle();
  if (error) throw error;
  if (!data?.id) throw new Error(`MAIL ${action.toUpperCase()} UPDATE WAS NOT APPLIED`);
  window.dispatchEvent(new Event('hashchange'));
}
function toast(message){ const node=document.createElement('div'); node.className='wem-toast'; node.textContent=message; document.body.appendChild(node); window.setTimeout(()=>node.remove(),1800); }
document.addEventListener('click', async (event) => {
  if (!active() || busy) return;
  const target = event.target instanceof Element ? event.target.closest('[data-star],[data-archive],[data-delete]') : null;
  if (!target) return;
  event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
  const action = target.hasAttribute('data-star') ? 'star' : target.hasAttribute('data-archive') ? 'archive' : 'delete';
  busy = true; target.disabled = true;
  try { await updateAction(action); toast(action === 'star' ? 'STAR UPDATED' : action === 'archive' ? 'MESSAGE ARCHIVED' : 'MESSAGE MOVED TO TRASH'); }
  catch (error) { console.error('[WOLVEX MAIL ACTION]', error); toast(error?.message || `${action.toUpperCase()} FAILED`); }
  finally { target.disabled = false; busy = false; }
}, true);
