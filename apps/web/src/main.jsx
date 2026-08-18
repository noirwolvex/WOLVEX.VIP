import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

function App() {
  return (
    <main className="app-shell">
      <p className="eyebrow">NOIR-WOLVEX</p>
      <h1>The next-generation social & professional platform.</h1>
      <p className="subtitle">Web foundation initialized. Social, freelance, education, creator and AI modules will be added incrementally.</p>
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
