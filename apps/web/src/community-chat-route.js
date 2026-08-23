import React from 'react';
import { createRoot } from 'react-dom/client';
import CommunityChat from './pages/CommunityChat';

const ROUTE_RE = /^#\/community\/([^/?#]+)$/;
let routeRoot = null;
let reactRoot = null;

function getCommunity(routeId) {
  const memory = window.__WOLVEX_ACTIVE_COMMUNITY__;
  if (memory && String(memory.id) === routeId) return memory;
  try {
    const raw = sessionStorage.getItem('wolvex:active-community');
    const stored = raw ? JSON.parse(raw) : null;
    if (stored && String(stored.id) === routeId) return stored;
  } catch {
    // Ignore storage failures and use the safe fallback below.
  }
  return {
    id: routeId,
    name: decodeURIComponent(routeId).replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    description: 'A new community inside WOLVEX.',
    image: '',
    members: 1,
    channels: ['general'],
  };
}

function clearCommunityHandoff() {
  delete window.__WOLVEX_ACTIVE_COMMUNITY__;
  try { sessionStorage.removeItem('wolvex:active-community'); } catch { /* ignore */ }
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

function sync() {
  const match = window.location.hash.match(ROUTE_RE);
  if (!match) {
    closeRouteRoot();
    return;
  }
  const routeId = decodeURIComponent(match[1]);
  openRouteRoot(getCommunity(routeId));
}

window.addEventListener('hashchange', sync);
window.addEventListener('DOMContentLoaded', sync);
sync();
