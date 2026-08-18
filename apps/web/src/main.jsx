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

function GoogleIcon() {
  return (
    <svg className="google-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M21.35 12.23c0-.72-.06-1.42-.18-2.09H12v3.96h5.24a4.48 4.48 0 0 1-1.94 2.94v2.45h3.14c1.84-1.69 2.91-4.18 2.91-7.26Z" />
      <path fill="#34A853" d="M12 21.6c2.63 0 4.84-.87 6.45-2.36l-3.14-2.45c-.87.58-1.98.92-3.31.92-2.54 0-4.7-1.72-5.47-4.03H3.28v2.53A9.73 9.73 0 0 0 12 21.6Z" />
      <path fill="#FBBC05" d="M6.53 13.68a5.84 5.84 0 0 1 0-3.36V7.79H3.28a9.76 9.76 0 0 0 0 8.42l3.25-2.53Z" />
      <path fill="#EA4335" d="M12 6.29c1.43 0 2.71.49 3.72 1.45l2.79-2.79C16.83 3.4 14.63 2.4 12 2.4a9.73 9.73 0 0 0-8.72 5.39l3.25 2.53C7.3 8.01 9.46 6.29 12 6.29Z" />
    </svg>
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
      if (!nextSession) {
        setProfile(null);
      } else {
        setProfile(undefined);
      }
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

        if (data.session) {
          await supabase.auth.signOut();
        }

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

  const handleGoogleAuth = async () => {
    resetFeedback();
    setLoading(true);

    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });

      if (oauthError) throw oauthError;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to continue with Google.');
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

  const handleProfileComplete = (savedProfile) => {
    setProfile(savedProfile);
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
    return <ProfileOnboarding user={session.user} onComplete={handleProfileComplete} />;
  }

  if (session) {
    const profileImage = profile.avatar_url || session.user.user_metadata?.avatar_url || session.user.user_metadata?.picture || '';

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
            <h1 className="hero-title hero-title-small">Welcome<br /><em>{profile.display_name || profile.username || 'back.'}</em></h1>
            <p className="hero-copy">Your WOLVEX identity is active. The ecosystem is waiting.</p>
          </div>
          <div className="access-panel">
            <div className="access-line" />
            <div className="access-user">
              <div className="avatar-chip avatar-chip-image">
                {profileImage ? <img src={profileImage} alt="Profile" /> : (profile.display_name?.[0] || profile.username?.[0] || 'U').toUpperCase()}
              </div>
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
            <p>{isCreate ? 'Create your account first. Then enter WOLVEX with your new identity.' : 'Sign in with the account you created.'}</p>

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

            <div className="auth-or"><span>OR</span></div>

            <button className="google-cta google-secondary" type="button" onClick={handleGoogleAuth} disabled={loading}>
              <GoogleIcon />
              <span>{isCreate ? 'Create with Google' : 'Continue with Google'}</span>
              <span className="cta-arrow">↗</span>
            </button>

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
          <span>Social</span>
          <span>Freelance</span>
          <span>Creator</span>
          <span>Education</span>
          <span>AI</span>
          <span>Developer</span>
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
