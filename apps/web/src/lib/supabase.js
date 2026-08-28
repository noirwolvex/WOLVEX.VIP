import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const rustCoreUrl = (import.meta.env.VITE_RUST_CORE_URL || 'http://localhost:8080').replace(/\/$/, '');

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY');
}

const rustProfileSelect = 'id,username,display_name,avatar_url,bio';

async function rustAwareFetch(input, init) {
  const requestUrl = typeof input === 'string' ? input : input?.url;
  if (requestUrl) {
    const parsed = new URL(requestUrl, window.location.origin);
    const isProfileRead =
      parsed.origin === new URL(supabaseUrl).origin &&
      parsed.pathname === '/rest/v1/profiles' &&
      parsed.searchParams.get('id')?.startsWith('eq.') &&
      parsed.searchParams.get('select') === rustProfileSelect;

    if (isProfileRead) {
      const id = parsed.searchParams.get('id').slice(3);
      const sourceHeaders = new Headers(init?.headers || (typeof input !== 'string' ? input.headers : undefined));
      const authorization = sourceHeaders.get('authorization');
      return fetch(`${rustCoreUrl}/api/profile/${encodeURIComponent(id)}`, {
        method: 'GET',
        headers: authorization ? { Authorization: authorization } : undefined,
        signal: init?.signal,
      });
    }
  }

  return fetch(input, init);
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  global: {
    fetch: rustAwareFetch,
  },
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});
