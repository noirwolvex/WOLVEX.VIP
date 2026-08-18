import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { supabase } from './lib/supabase';
import './styles.css';

const GoogleMark = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="google-mark">
    <path fill="#4285F4" d="M21.6 12.23c0-.7-.06-1.38-.18-2.03H12v3.84h5.38a4.6 4.6 0 0 1-1.99 3.02v2.51h3.22c1.88-1.73 2.99-4.28 2.99-7.34Z" />
    <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.61-2.43l-3.22-2.51c-.9.61-2.04.97-3.39.97-2.6 0-4.8-1.76-5.59-4.12H3.08v2.59A9.98 9.98 0 0 0 12 22Z" />
    <path fill="#FBBC05" d="M6.41 13.91A6 6 0 0 1 6.1 12c0-.67.12-1.32.31-1.91V7.5H3.08A10 10 0 0 0 2 12c0 1.62.39 3.15 1.08 4.5l3.33-2.59Z" />
    <path fill="#EA4335" d="M12 5.97c1.47 0 2.79.5 3.83 1.49l2.87-2.87C16.95 2.96 14.7 2 12 2a9.98 9.98 0 0 0-8.92 5.5l3.33 2.59C7.2 7.73 9.4 5.97 12 5.97Z" />
  </svg>
);

async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  if (error) throw error;
}

function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const handleGoogleLogin = async () => {
    try {
      setLoading(true);
      setError('');
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google login failed.');
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setError('');
    const { error: logoutError } = await supabase.auth.signOut();
    if (logoutError) setError(logoutError.message);
  };

  return (
    <main className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <section className="auth-layout">
        <div className="brand-panel">
          <div className="brand-lockup">
            <div className="brand-mark">W</div>
            <span>WOLVEX.VIP</span>
          </div>

          <div className="brand-copy">
            <p className="kicker">ONE PLATFORM. MANY POSSIBILITIES.</p>
            <h1>Build. Connect. Create. <span>Belong.</span></h1>
            <p className="lead">
              A premium digital ecosystem for people, creators, professionals, developers, learners and businesses.
            </p>
          </div>

          <div className="feature-row" aria-label="Platform highlights">
            <span>Social</span>
            <span>Professional</span>
            <span>Creator</span>
            <span>Freelance</span>
            <span>AI</span>
          </div>
        </div>

        <div className="auth-card">
          {!session ? (
            <>
              <div className="auth-heading">
                <p className="kicker">WELCOME TO WOLVEX</p>
                <h2>Enter your world.</h2>
                <p>Sign in to continue to your WOLVEX.VIP experience.</p>
              </div>

              <div className="auth-action">
                <button
                  type="button"
                  className="google-button auth-button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                >
                  <GoogleMark />
                  <span>{loading ? 'Connecting…' : 'Continue with Google'}</span>
                </button>
              </div>

              <p className="fine-print">
                By continuing, you agree to use WOLVEX.VIP responsibly and respect the community.
              </p>
            </>
          ) : (
            <div className="signed-in">
              <div className="signed-in-badge">SIGNED IN</div>
              <h2>Welcome back.</h2>
              <p className="user-email">{session.user.email}</p>
              <button type="button" className="secondary-button auth-button" onClick={handleLogout}>
                Log out
              </button>
            </div>
          )}

          {error && <p className="error" role="alert">{error}</p>}
        </div>
      </section>

      <footer className="site-footer">
        <span>WOLVEX.VIP</span>
        <span>© 2026</span>
        <span>Social · Professional · AI · Creator</span>
      </footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
