import React, { useState } from 'react';
import { supabase } from './lib/supabase';

export default function ProfileOnboarding({ user, onComplete }) {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setError('');

    const normalizedUsername = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (normalizedUsername.length < 3) {
      setError('Username must contain at least 3 letters or numbers.');
      return;
    }
    if (!displayName.trim()) {
      setError('Enter your display name.');
      return;
    }

    try {
      setLoading(true);
      const { data, error: upsertError } = await supabase
        .from('profiles')
        .upsert({
          id: user.id,
          username: normalizedUsername,
          display_name: displayName.trim(),
          bio: bio.trim() || null,
        })
        .select()
        .single();

      if (upsertError) throw upsertError;
      onComplete(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to save your profile.';
      setError(message.includes('profiles_username_key') ? 'That username is already taken.' : message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="site-shell signed-in-shell onboarding-shell" id="top">
      <div className="grain" />
      <div className="ambient ambient-gold" />
      <div className="ambient ambient-blue" />

      <header className="topbar">
        <div className="brand">
          <div className="wmark" aria-hidden="true"><span>W</span></div>
          <span>WOLVEX<span className="brand-dot">.</span>VIP</span>
        </div>
        <span className="topbar-note">CREATE YOUR IDENTITY</span>
      </header>

      <section className="onboarding-layout">
        <div className="onboarding-copy">
          <p className="kicker">FIRST IMPRESSION</p>
          <h1 className="hero-title hero-title-small">Make it<br /><em>yours.</em></h1>
          <p className="hero-copy">Your profile is the identity that connects everything inside WOLVEX.VIP.</p>
        </div>

        <div className="access-panel onboarding-panel">
          <div className="access-line" />
          <p className="module-label">PROFILE SETUP</p>
          <h2>Define your<br /><span>identity.</span></h2>

          <form className="auth-form" onSubmit={submit}>
            <label>
              <span>Username</span>
              <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="yourname" autoComplete="off" />
            </label>
            <label>
              <span>Display name</span>
              <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Your name" autoComplete="name" />
            </label>
            <label>
              <span>Bio <small>optional</small></span>
              <textarea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell people what you do…" maxLength={160} rows={3} />
            </label>
            <button className="google-cta primary-auth-button" type="submit" disabled={loading}>
              <span>{loading ? 'Saving…' : 'Save profile'}</span>
              <span className="cta-arrow">↗</span>
            </button>
          </form>

          {error && <p className="error">{error}</p>}
          <div className="module-foot"><span>PROFILE</span><span>•</span><span>WOLVEX IDENTITY</span></div>
        </div>
      </section>
    </main>
  );
}
