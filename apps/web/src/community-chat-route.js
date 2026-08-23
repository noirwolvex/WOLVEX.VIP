import React from 'react';
import { createRoot } from 'react-dom/client';
import { supabase } from './lib/supabase';
import CommunityChat from './pages/CommunityChat';

const ROUTE_RE = /^#\/community\/([^/?#]+)$/;
let routeRoot = null;
let reactRoot = null;

function getCommunity() {
  const memory = window.__WOLVEX_ACTIVE_COMMUNITY__;
  if (memory) return memory;
  try {
    const raw = sessionStorage.getItem('wolvex:active-community');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clearCommunityHandoff() {
  delete window.__WOLVEX_ACTIVE_COMMUNITY__;
  try { sessionStorage.removeItem('wolvex:active-community'); } catch { /* ignore storage errors */ }
}

function closeRouteRoot() {
  if (reactRoot) { reactRoot.unmount(); reactRoot = null; }
  if (routeRoot) { routeRoot.remove(); routeRoot = null; }
  document.documentElement.classList.remove('wolvex-chat-route-active');
  document.body.classList.remove('wolvex-chat-route-active');
  document.body.style.overflow = '';
}

function returnToCommunities() {
  clearCommunityHandoff();
  closeRouteRoot();
  window.location.hash = '#/home';
  window.setTimeout(() => {
    document.dispatchEvent(new CustomEvent('noir:community', { detail: { action: 'create' } }));
  }, 0);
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
  reactRoot.render(<CommunityChat community={community} onBack={returnToCommunities} />);
}

async function sync() {
  const match = window.location.hash.match(ROUTE_RE);
  if (!match) { closeRouteRoot(); return; }
  const { data } = await supabase.auth.getSession();
  if (!data.session) { closeRouteRoot(); window.location.hash = '#/home'; return; }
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
    clearCommunityHandoff(); closeRouteRoot(); window.location.hash = '#/home';
  }
});
sync();
