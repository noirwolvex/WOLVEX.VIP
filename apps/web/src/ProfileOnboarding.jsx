import React, { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import { errorMessage, isDuplicate } from './lib/errors';

const MAX_AVATAR_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

function providerAvatar(user) {
  return user?.user_metadata?.avatar_url || user?.user_metadata?.picture || '';
}
function randomId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
function isAuthError(error) {
  const status = Number(error?.status ?? error?.statusCode ?? 0);
  const code = String(error?.code ?? '').toUpperCase();
  const text = String(error?.message ?? error?.error_description ?? '').toLowerCase();
  return status === 401 || code === 'PGRST301' || text.includes('jwt') || text.includes('token is expired') || text.includes('invalid jwt');
}
async function ensureSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (data.session?.user) return data.session;
  const refreshed = await supabase.auth.refreshSession();
  if (refreshed.error || !refreshed.data.session) throw refreshed.error || new Error('Your session expired. Please sign in again.');
  return refreshed.data.session;
}
async function withAuthRetry(operation) {
  let refreshed = false;
  while (true) {
    await ensureSession();
    try {
      return await operation();
    } catch (error) {
      if (!isAuthError(error) || refreshed) throw error;
      refreshed = true;
      const next = await supabase.auth.refreshSession();
      if (next.error) throw next.error;
    }
  }
}

export default function ProfileOnboarding({ user, profile, onComplete }) {
  const initialAvatar = profile?.avatar_url || providerAvatar(user);
  const [username, setUsername] = useState(profile?.username || '');
  const [displayName, setDisplayName] = useState(profile?.display_name || user?.user_metadata?.full_name || user?.user_metadata?.name || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(initialAvatar);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(initialAvatar);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => () => {
    if (previewUrl?.startsWith('blob:')) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const handleAvatarChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    if (!ALLOWED_TYPES.has(file.type)) { setError('Please choose a JPG, PNG, WEBP, or GIF image.'); return; }
    if (file.size > MAX_AVATAR_SIZE) { setError('Profile image must be 5MB or smaller.'); return; }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const uploadAvatar = async () => {
    if (!selectedFile) return avatarUrl || null;
    const extension = selectedFile.name.split('.').pop()?.toLowerCase() || 'jpg';
    const path = `${user.id}/${randomId()}.${extension}`;
    const { data, error: uploadError } = await withAuthRetry(() => supabase.storage.from('avatars').upload(path, selectedFile, { cacheControl: '3600', contentType: selectedFile.type, upsert: false }));
    if (uploadError) throw new Error(`Profile photo upload failed: ${errorMessage(uploadError, 'unknown storage error')}`);
    return supabase.storage.from('avatars').getPublicUrl(data.path).data.publicUrl;
  };

  const usernameTaken = async (value) => {
    const { data } = await withAuthRetry(() => supabase.from('profiles').select('id').eq('username', value).neq('id', user.id).limit(1));
    return (data || []).length > 0;
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    const normalizedUsername = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (normalizedUsername.length < 3) { setError('Username must contain at least 3 letters or numbers.'); return; }
    if (!displayName.trim()) { setError('Enter your display name.'); return; }
    try {
      setLoading(true);
      if (await usernameTaken(normalizedUsername)) { setError('That username is already taken. Please choose another one.'); return; }
      const nextAvatarUrl = await uploadAvatar();
      const { data, error: upsertError } = await withAuthRetry(() => supabase.from('profiles').upsert({ id: user.id, username: normalizedUsername, display_name: displayName.trim(), bio: bio.trim() || null, avatar_url: nextAvatarUrl, updated_at: new Date().toISOString() }, { onConflict: 'id' }).select().single());
      if (upsertError) throw upsertError;
      setUsername(normalizedUsername);
      setAvatarUrl(nextAvatarUrl || '');
      setSelectedFile(null);
      onComplete(data);
    } catch (err) {
      setError(isDuplicate(err, 'username') ? 'That username is already taken. Please choose another one.' : errorMessage(err, 'Unable to save your profile.'));
      console.error('Profile save failed', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="site-shell signed-in-shell onboarding-shell" id="top">
      <div className="grain" />
      <div className="ambient ambient-gold" />
      <div className="ambient ambient-blue" />
      <header className="topbar"><div className="brand"><div className="wmark" aria-hidden="true"><span>W</span></div><span>WOLVEX<span className="brand-dot">.</span>VIP</span></div><span className="topbar-note">CREATE YOUR IDENTITY</span></header>
      <section className="onboarding-layout">
        <div className="onboarding-copy"><p className="kicker">FIRST IMPRESSION</p><h1 className="hero-title hero-title-small">Make it<br /><em>yours.</em></h1><p className="hero-copy">Your profile is the identity that connects everything inside WOLVEX.VIP. You will only see this setup once.</p></div>
        <div className="access-panel onboarding-panel"><div className="access-line" /><p className="module-label">PROFILE SETUP</p><h2>Define your<br /><span>identity.</span></h2>
          <div className="identity-card"><div className="identity-avatar">{previewUrl ? <img src={previewUrl} alt="Account" /> : <span>{(user?.email?.[0] || 'U').toUpperCase()}</span>}</div><div className="identity-details"><span>ACCOUNT IDENTITY · LOCKED</span><strong>{user?.email || 'Authenticated account'}</strong><small>Account email and provider identity cannot be edited here.</small></div></div>
          <form className="auth-form" onSubmit={submit}><label><span>Username</span><input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="yourname" autoComplete="off" required /></label><label><span>Display name</span><input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Your name" autoComplete="name" required /></label><label><span>Bio <small>optional</small></span><textarea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell people what you do…" maxLength={160} rows={3} /></label><label className="file-picker-label"><span>Profile photo <small>optional</small></span><span className="file-picker"><strong>{selectedFile ? selectedFile.name : previewUrl ? 'Use current account image or choose another' : 'Choose an image'}</strong><span>{selectedFile ? 'Change' : 'Upload'}</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleAvatarChange} /></span></label><button className="google-cta primary-auth-button" type="submit" disabled={loading}><span>{loading ? 'Saving…' : 'Save profile'}</span><span className="cta-arrow">↗</span></button></form>
          {error && <p className="error">{error}</p>}<div className="module-foot"><span>PROFILE</span><span>•</span><span>WOLVEX IDENTITY</span></div>
        </div>
      </section>
    </main>
  );
}
