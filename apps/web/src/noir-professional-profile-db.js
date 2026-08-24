import { supabase } from './lib/supabase';

const ROUTE = '#/professional-profile';
const KEY = 'wolvex-professional-identity-fallback';
const LEGACY_KEYS = ['wolvex-professional-identity-v2', 'wolvex-professional-profile:guest'];
const TABLE = 'professional_profiles';

// Professional-profile data is now Supabase-first.
// localStorage is used only as a one-time migration source when no DB row exists.
const originalGetItem = localStorage.getItem.bind(localStorage);
const originalSetItem = localStorage.setItem.bind(localStorage);
let syncing = false;
let saveTimer = null;
let currentUserId = null;
let profileCache = null;
let profileCacheSerialized = null;

const active = () => location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);

function readLegacyLocalProfile() {
  for (const storageKey of [KEY, ...LEGACY_KEYS]) {
    try {
      const raw = originalGetItem(storageKey);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore malformed legacy/local data and continue migration.
    }
  }
  return null;
}

function cacheProfile(data) {
  if (!data || typeof data !== 'object') return;
  profileCache = data;
  profileCacheSerialized = JSON.stringify(data);
}

function refreshProfilePage() {
  if (!active()) return;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

async function getUserId() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user.id;
}

async function loadFromDatabase() {
  const userId = await getUserId();
  currentUserId = userId;
  if (!userId) return;

  const { data, error } = await supabase
    .from(TABLE)
    .select('profile_data')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.error('[WOLVEX] Unable to load professional profile from Supabase:', error);
    return;
  }

  if (data?.profile_data && typeof data.profile_data === 'object') {
    cacheProfile(data.profile_data);
    refreshProfilePage();
    return;
  }

  // One-time migration path for existing local professional-profile data.
  const legacyProfile = readLegacyLocalProfile();
  if (legacyProfile) {
    cacheProfile(legacyProfile);
    await saveToDatabase(legacyProfile, userId);
    refreshProfilePage();
    return;
  }

  // Keep the page functional with its existing DEFAULT profile until the user saves.
  profileCache = null;
  profileCacheSerialized = null;
}

async function saveToDatabase(profile, userId = currentUserId) {
  if (!profile || typeof profile !== 'object') return false;

  const resolvedUserId = userId || await getUserId();
  if (!resolvedUserId) return false;
  currentUserId = resolvedUserId;

  // Update the in-memory source immediately so the current UI remains unchanged.
  cacheProfile(profile);

  const { error } = await supabase
    .from(TABLE)
    .upsert(
      {
        user_id: resolvedUserId,
        profile_data: profile,
      },
      { onConflict: 'user_id' },
    );

  if (error) {
    console.error('[WOLVEX] Unable to save professional profile to Supabase:', error);
    return false;
  }

  return true;
}

function scheduleDatabaseSave(profile) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    void saveToDatabase(profile);
  }, 150);
}

// Keep the existing professional-profile code untouched: it still calls
// localStorage.getItem/setItem, but these two calls now resolve to Supabase-backed memory.
const interceptedGetItem = function interceptedGetItem(key) {
  if (key === KEY) return profileCacheSerialized;
  return originalGetItem(key);
};

const interceptedSetItem = function interceptedSetItem(key, value) {
  if (key !== KEY || syncing || typeof value !== 'string') {
    originalSetItem(key, value);
    return;
  }

  try {
    const profile = JSON.parse(value);
    cacheProfile(profile);
    scheduleDatabaseSave(profile);
  } catch {
    // Preserve existing behavior for malformed payloads without writing profile data locally.
    console.warn('[WOLVEX] Ignored invalid professional profile payload.');
  }
};

try {
  Object.defineProperty(localStorage, 'getItem', {
    configurable: true,
    value: interceptedGetItem,
  });
  Object.defineProperty(localStorage, 'setItem', {
    configurable: true,
    value: interceptedSetItem,
  });
} catch (error) {
  console.warn('[WOLVEX] Professional profile Supabase bridge could not intercept storage access:', error);
}

async function boot() {
  await loadFromDatabase();
}

window.addEventListener('hashchange', () => {
  if (active()) void loadFromDatabase();
});

window.addEventListener('pageshow', () => {
  if (active()) void loadFromDatabase();
});

document.addEventListener('DOMContentLoaded', () => {
  void boot();
}, { once: true });

void boot();
