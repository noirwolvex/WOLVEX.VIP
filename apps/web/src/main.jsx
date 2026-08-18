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

  if (error) {
    throw error;
  }
}

function GoogleIcon() {
  return (
    <svg
      className="google-icon"
      viewBox="0 0 24 24"
      aria-hidden="true"
      width="20"
      height="20"
    >
      <path
        fill="#4285F4"
        d="M21.35 12.23c0-.72-.06-1.42-.18-2.09H12v3.96h5.24a4.48 4.48 0 0 1-1.94 2.94v2.45h3.14c1.84-1.69 2.91-4.18 2.91-7.26Z"
      />
      <path
        fill="#34A853"
        d="M12 21.6c2.63 0 4.84-.87 6.45-2.36l-3.14-2.45c-.87.58-1.98.92-3.31.92-2.54 0-4.7-1.72-5.47-4.03H3.28v2.53A9.73 9.73 0 0 0 12 21.6Z"
      />
      <path
        fill="#FBBC05"
        d="M6.53 13.68a5.84 5.84 0 0 1 0-3.36V7.79H3.28a9.76 9.76 0 0 0 0 8.42l3.25-2.53Z"
      />
      <path
        fill="#EA4335"
        d="M12 6.29c1.43 0 2.71.49 3.72 1.45l2.79-2.79C16.83 3.4 14.63 2.4 12 2.4a9.73 9.73 0 0 0-8.72 5.39l3.25 2.53C7.3 8.01 9.46 6.29 12 6.29Z"
      />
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
      setError(
        err instanceof Error ? err.message : 'Unable to continue with Google.',
      );
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      setLoading(true);
      setError('');

      const { error: logoutError } = await supabase.auth.signOut();

      if (logoutError) {
        throw logoutError;
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to log out.',
      );
    } finally {
      setLoading(false);
    }
  };

  if (session) {
    return (
      <main className="app-shell">
        <div className="background-orb orb-one" />
        <div className="background-orb orb-two" />

        <section className="auth-card signed-in-card">
          <div className="brand-mark">W</div>

          <p className="eyebrow">WOLVEX.VIP</p>

          <h1 className="auth-title">
            Welcome back.
          </h1>

          <p className="subtitle">
            You are signed in and ready to enter the WOLVEX ecosystem.
          </p>

          <div className="user-panel">
            <div className="user-avatar">
              {(session.user.email?.[0] || 'U').toUpperCase()}
            </div>

            <div className="user-details">
              <span className="user-label">Signed in as</span>
              <strong className="user-email">
                {session.user.email}
              </strong>
            </div>
          </div>

          <button
            className="auth-button secondary-button"
            type="button"
            onClick={handleLogout}
            disabled={loading}
          >
            {loading ? 'Signing out…' : 'Sign out'}
          </button>

          {error && <p className="error">{error}</p>}
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <div className="background-orb orb-one" />
      <div className="background-orb orb-two" />
      <div className="background-grid" />

      <section className="auth-card">
        <div className="brand-mark">W</div>

        <p className="eyebrow">WOLVEX.VIP</p>

        <h1 className="auth-title">
          One world.
          <br />
          Infinite possibilities.
        </h1>

        <p className="subtitle">
          Social. Professional. Creative.
          <br />
          Freelance. Education. AI.
        </p>

        <div className="divider">
          <span>ENTER THE ECOSYSTEM</span>
        </div>

        <div className="auth-action">
          <button
            className="auth-button google-button"
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
          >
            <GoogleIcon />
            <span>
              {loading ? 'Connecting…' : 'Continue with Google'}
            </span>
          </button>
        </div>

        <p className="legal-text">
          By continuing, you agree to the WOLVEX.VIP Terms and Privacy Policy.
        </p>

        {error && <p className="error">{error}</p>}

        <div className="login-footer">
          <span>WOLVEX.VIP</span>
          <span className="footer-dot">•</span>
          <span>The next-generation platform</span>
        </div>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
