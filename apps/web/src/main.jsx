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

function App() {
  const [session, setSession] = useState(null);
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
      setError('');
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google login failed.');
    }
  };

  const handleLogout = async () => {
    const { error: logoutError } = await supabase.auth.signOut();
    if (logoutError) setError(logoutError.message);
  };

  return (
    <main className="app-shell">
      <p className="eyebrow">NOIR-WOLVEX</p>
      <h1>The next-generation social & professional platform.</h1>

      {session ? (
        <section>
          <p className="subtitle">Signed in as {session.user.email}</p>
          <button type="button" onClick={handleLogout}>Log out</button>
        </section>
      ) : (
        <section>
          <p className="subtitle">Sign in to enter NOIR-WOLVEX.</p>
          <button type="button" onClick={handleGoogleLogin}>
            Continue with Google
          </button>
        </section>
      )}

      {error && <p role="alert">{error}</p>}
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
