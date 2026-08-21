import React from 'react';

export default function Notifications({notifications,unread,loadNotifications,note}){
  return <section className="notifications-card">
    <div className="dashboard-heading"><div><p className="dashboard-kicker">NOTIFICATIONS</p><h1>Your <em>activity.</em></h1></div><button className="create-post-button" onClick={async()=>{const ids=notifications.filter(n=>!n.read_at).map(n=>n.id);if(ids.length){await loadNotifications(ids)}}}>{unread?'Mark all read':'All caught up'}</button></div>
    {notifications.length?notifications.map(n=><div className={`notification-row ${n.read_at?'read':''}`} key={n.id}><div className="notification-avatar">{n.actor?.avatar_url?<img src={n.actor.avatar_url} alt=""/>:(n.actor?.display_name?.[0]||'W').toUpperCase()}</div><div><strong>{note(n)}</strong><span>{new Date(n.created_at).toLocaleString()}</span></div></div>):<div className="empty-notifications">No notifications yet.</div>}
  </section>
}
