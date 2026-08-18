import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { supabase } from './lib/supabase';
import './styles.css';

async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });

  if (error) throw error;
}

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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted) return;
      if (sessionError) {
        setError(sessionError.message);
        return;
      }
      setSession(data.session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleGoogleLogin = async () => {
    try {
      setLoading(true);
      setError('');
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to continue with Google.');
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      setLoading(true);
      setError('');
      const { error: logoutError } = await supabase.auth.signOut();
      if (logoutError) throw logoutError;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log out.');
    } finally {
      setLoading(false);
    }
  };

  if (session) {
    return (
      <main className="site-shell signed-in-shell">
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
            <h1 className="hero-title hero-title-small">Welcome<br /><em>back.</em></h1>
            <p className="hero-copy">Your WOLVEX identity is active. The ecosystem is waiting.</p>
          </div>

          <div className="access-panel">
            <div className="access-line" />
            <div className="access-user">
              <div className="avatar-chip">{(session.user.email?.[0] || 'U').toUpperCase()}</div>
              <div>
                <span>Signed in as</span>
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
        <nav className="topnav" aria-label="Primary navigation">
          <a href="#vision">Vision</a>
          <a href="#ecosystem">Ecosystem</a>
          <a href="#access">Access</a>
        </nav>
        <span className="topbar-note">PRIVATE BETA</span>
      </header>

      <section className="hero-layout">
        <div className="hero-copy-block" id="vision">
          <p className="kicker hero-kicker">A NEW DIGITAL CLASS</p>
          <h1 className="hero-title">
            Build a life<br />
            <span>worth</span> logging<br />
            <em>into.</em>
          </h1>
          <p className="hero-copy">
            One identity for social, work, creation, learning and the next generation of AI.
          </p>
          <div className="hero-meta">
            <span>EST. 2026</span>
            <span className="meta-line" />
            <span>WOLVEX.VIP</span>
          </div>
        </div>

        <aside className="access-area" id="access">
          <div className="access-header">
            <span className="access-index">01</span>
            <span>ENTER THE ECOSYSTEM</span>
          </div>

          <div className="login-module">
            <div className="module-topline">
              <span>SECURE ACCESS</span>
              <span className="signal"><i /> LIVE</span>
            </div>
            <h2>Welcome to<br /><span>WOLVEX.</span></h2>
            <p>Sign in once. Move everywhere.</p>

            <button className="google-cta" type="button" onClick={handleGoogleLogin} disabled={loading}>
              <GoogleIcon />
              <span>{loading ? 'Connecting…' : 'Continue with Google'}</span>
              <span className="cta-arrow">↗</span>
            </button>

            {error && <p className="error">{error}</p>}

            <div className="module-foot">
              <span>ENCRYPTED SESSION</span>
              <span>•</span>
              <span>SUPABASE AUTH</span>
            </div>
          </div>
        </aside>
      </section>

      <section className="lower-strip" id="ecosystem">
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
