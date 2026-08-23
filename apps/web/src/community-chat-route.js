import React from 'react';
import { createRoot } from 'react-dom/client';
import { supabase } from './lib/supabase';
import CommunityChat from './pages/CommunityChat';

const ROUTE_RE = /^#\/community\/([^/?#]+)$/;
let routeRoot = null;
let reactRoot = null;
let authSubscription = null;

function getCommunity() {
  try {
    const raw = sessionStorage.getItem('wolvex:active-community');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function closeRouteRoot() {
  if (reactRoot) {
    reactRoot.unmount();
    reactRoot = null;
  }
  if (routeRoot) {
    routeRoot.remove();
    routeRoot = null;
  }
  document.documentElement.classList.remove('wolvex-chat-route-active');
  document.body.classList.remove('wolvex-chat-route-active');
  document.body.style.overflow = '';
}

function openRouteRoot(community) {
  closeRouteRoot();
  routeRoot = document.createElement('div');
  routeRoot.id = 'wolvex-community-chat-route';
  document.body.appendChild(routeRoot);
  document.documentElement.classList.add('wolvex-chat-route-active');
  document.body.classList.add('wolvex-chat-route-active');
  document.body.style.overflow = 'hidden';
  reactRoot = createRoot(routeRoot);
  reactRoot.render(<CommunityChat community={community} onBack={() => { sessionStorage.removeItem('wolvex:active-community'); window.history.back(); }} />);
}

async function sync() {
  const match = window.location.hash.match(ROUTE_RE);
  if (!match) {
    closeRouteRoot();
    return;
  }
  const { data } = await supabase.auth.getSession();
  if (!data.session) {
    closeRouteRoot();
    window.location.hash = '#/home';
    return;
  }
  const community = getCommunity();
  if (!community || String(community.id) !== decodeURIComponent(match[1])) {
    closeRouteRoot();
    window.location.hash = '#/home';
    return;
  }
  openRouteRoot(community);
}

window.addEventListener('hashchange', sync);
window.addEventListener('DOMContentLoaded', sync);
supabase.auth.onAuthStateChange((_event, session) => {
  if (!session && ROUTE_RE.test(window.location.hash)) {
    closeRouteRoot();
    window.location.hash = '#/home';
  }
});
sync();
