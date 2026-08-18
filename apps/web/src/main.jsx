import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { supabase } from './lib/supabase';
import ProfileOnboarding from './ProfileOnboarding';
import './styles.css';
import './auth-overrides.css';

function WMark() {
  return (
    <div className="wmark" aria-hidden="true">
      <span>W</span>
    </div>
  );
}

function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(undefined);
  const [mode, setMode] = useState('create');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;

    const loadSessionAndProfile = async () => {
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (!mounted) return;
      if (sessionError) {
        setError(sessionError.message);
        setProfile(null);
        return;
      }

      const nextSession = data.session;
      setSession(nextSession);

      if (!nextSession) {
        setProfile(null);
        return;
      }

      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url, bio')
        .eq('id', nextSession.user.id)
        .maybeSingle();

      if (!mounted) return;
      if (profileError) {
        setError(profileError.message);
        setProfile(null);
        return;
      }

      setProfile(profileData);
    };

    loadSessionAndProfile();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setProfile(nextSession ? undefined : null);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session || profile !== undefined) return;

    let cancelled = false;
    supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, bio')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data, error: profileError }) => {
        if (cancelled) return;
        if (profileError) {
          setError(profileError.message);
          setProfile(null);
          return;
        }
        setProfile(data);
      });

    return () => {
      cancelled = true;
    };
  }, [session, profile]);

  const resetFeedback = () => {
    setError('');
    setMessage('');
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setPassword('');
    resetFeedback();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    resetFeedback();

    if (!email.trim() || !password) {
      setError('Enter your email and password to continue.');
      return;
    }

    if (password.length < 8) {
      setError('Your password must contain at least 8 characters.');
      return;
    }

    try {
      setLoading(true);

      if (mode === 'create') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin },
        });

        if (signUpError) throw signUpError;
        if (data.session) await supabase.auth.signOut();

        setMode('login');
        setMessage('Account created. Check your email to verify your account, then sign in below.');
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (signInError) throw signInError;
        setSession(data.session);
        setProfile(undefined);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    resetFeedback();
    setLoading(true);

    try {
      const { error: logoutError } = await supabase.auth.signOut();
      if (logoutError) throw logoutError;
      setSession(null);
      setProfile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log out.');
    } finally {
      setLoading(false);
    }
  };

  if (session && profile === undefined) {
    return (
      <main className="site-shell signed-in-shell">
        <div className="ambient ambient-gold" />
        <div className="ambient ambient-blue" />
        <section className="loading-screen">
          <div className="wmark"><span>W</span></div>
          <p>Preparing your WOLVEX identity…</p>
        </section>
      </main>
    );
  }

  if (session && !profile) {
    return <ProfileOnboarding user={session.user} onComplete={setProfile} />;
  }

  if (session) {
    return (
      <main className="site-shell signed-in-shell" id="top">
        <div className="ambient ambient-gold" />
        <div className="ambient ambient-blue" />
        <header className="topbar">
          <a className="brand" href="#top" aria-label="WOLVEX.VIP home">
            <WMark />
            <span>WOLVEX<span className="brand-dot">.</span>VIP</span>
          </a>
          <span className="topbar-note">PRIVATE BETA</span>
        </header>

        <section className="signed-in-layout">
          <div>
            <p className="kicker">ACCESS GRANTED</p>
            <h1 className="hero-title hero-title-small">Welcome<br /><em>{profile.display_name || profile.username}</em></h1>
            <p className="hero-copy">Your WOLVEX identity is active. The ecosystem is waiting.</p>
          </div>
          <div className="access-panel">
            <div className="access-line" />
            <div className="access-user">
              <div className="avatar-chip">{(profile.display_name?.[0] || profile.username?.[0] || 'U').toUpperCase()}</div>
              <div>
                <span>@{profile.username}</span>
                <strong>{session.user.email}</strong>
              </div>
            </div>
            <button className="ghost-button" type="button" onClick={handleLogout} disabled={loading}>
              {loading ? 'Signing out…' : 'Sign out'}
            </button>
            {error && <p className="error">{error}</p>}
          </div>
        </section>
      </main>
    );
  }

  const isCreate = mode === 'create';

  return (
    <main className="site-shell" id="top">
      <div className="grain" />
      <div className="ambient ambient-gold" />
      <div className="ambient ambient-blue" />
      <div className="light-sweep light-sweep-one" />
      <div className="light-sweep light-sweep-two" />

      <header className="topbar">
        <a className="brand" href="#top" aria-label="WOLVEX.VIP home">
          <WMark />
          <span>WOLVEX<span className="brand-dot">.</span>VIP</span>
        </a>
        <nav className="topnav" aria-label="Authentication">
          <button className={isCreate ? 'active' : ''} type="button" onClick={() => switchMode('create')}>Create account</button>
          <button className={!isCreate ? 'active' : ''} type="button" onClick={() => switchMode('login')}>Log in</button>
        </nav>
        <span className="topbar-note">PRIVATE BETA</span>
      </header>

      <section className="hero-layout">
        <div className="hero-copy-block">
          <p className="kicker hero-kicker">A NEW DIGITAL CLASS</p>
          <h1 className="hero-title">
            {isCreate ? <>Create a life<br /><span>worth</span> logging<br /><em>into.</em></> : <>Return to a life<br /><span>worth</span> logging<br /><em>into.</em></>}
          </h1>
          <p className="hero-copy">One identity for social, work, creation, learning and the next generation of AI.</p>
          <div className="hero-meta">
            <span>EST. 2026</span>
            <span className="meta-line" />
            <span>WOLVEX.VIP</span>
          </div>
        </div>

        <aside className="access-area">
          <div className="access-header">
            <span className="access-index">01</span>
            <span>{isCreate ? 'CREATE YOUR IDENTITY' : 'ENTER YOUR IDENTITY'}</span>
          </div>

          <div className="login-module auth-module">
            <div className="module-topline">
              <span>{isCreate ? 'NEW ACCOUNT' : 'SECURE ACCESS'}</span>
              <span className="signal"><i /> LIVE</span>
            </div>

            <h2>{isCreate ? <>Begin<br /><span>here.</span></> : <>Welcome<br /><span>back.</span></>}</h2>
            <p>{isCreate ? 'Create your account first. Then sign in to enter WOLVEX.' : 'Sign in with the account you created.'}</p>

            <form className="auth-form" onSubmit={handleSubmit}>
              <label>
                <span>Email address</span>
                <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" required />
              </label>
              <label>
                <span>Password</span>
                <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Minimum 8 characters" autoComplete={isCreate ? 'new-password' : 'current-password'} minLength={8} required />
              </label>
              <button className="google-cta primary-auth-button" type="submit" disabled={loading}>
                <span>{loading ? 'Please wait…' : isCreate ? 'Create account' : 'Log in'}</span>
                <span className="cta-arrow">↗</span>
              </button>
            </form>

            {message && <p className="auth-message">{message}</p>}
            {error && <p className="error">{error}</p>}

            <div className="auth-switch">
              {isCreate ? (
                <span>Already have an account? <button type="button" onClick={() => switchMode('login')}>Log in</button></span>
              ) : (
                <span>New to WOLVEX? <button type="button" onClick={() => switchMode('create')}>Create account</button></span>
              )}
            </div>

            <div className="module-foot">
              <span>ENCRYPTED SESSION</span>
              <span>•</span>
              <span>SUPABASE AUTH</span>
            </div>
          </div>
        </aside>
      </section>

      <section className="lower-strip">
        <div className="strip-label">THE ECOSYSTEM</div>
        <div className="strip-items">
          <span>Social</span><span>Freelance</span><span>Creator</span><span>Education</span><span>AI</span><span>Developer</span>
        </div>
      </section>

      <footer className="site-footer">
        <span>WOLVEX<span className="brand-dot">.</span>VIP</span>
        <span>Exclusive by design.</span>
        <span>© 2026</span>
      </footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
