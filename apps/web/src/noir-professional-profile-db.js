import { supabase } from './lib/supabase';

const ROUTE = '#/professional-profile';
const KEY = 'wolvex-professional-identity-fallback';
const LEGACY_KEYS = ['wolvex-professional-identity-v2', 'wolvex-professional-profile:guest'];
const TABLE = 'professional_profiles';

const originalSetItem = localStorage.setItem.bind(localStorage);
let syncing = false;
let saveTimer = null;
let currentUserId = null;

const active = () => location.hash === ROUTE || location.hash.startsWith(`${ROUTE}/`);

function readLocal() {
  for (const storageKey of [KEY, ...LEGACY_KEYS]) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore malformed legacy/local data and continue.
    }
  }
  return null;
}

function writeLocal(data) {
  syncing = true;
  try {
    originalSetItem(KEY, JSON.stringify(data));
  } finally {
    syncing = false;
  }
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
    console.error('[WOLVEX] Unable to load professional profile:', error);
    return;
  }

  if (data?.profile_data && typeof data.profile_data === 'object') {
    writeLocal(data.profile_data);
    refreshProfilePage();
    return;
  }

  const localProfile = readLocal();
  if (localProfile) await saveToDatabase(localProfile, userId);
}

async function saveToDatabase(profile, userId = currentUserId) {
  if (!userId || !profile || typeof profile !== 'object') return;

  const { error } = await supabase
    .from(TABLE)
    .upsert(
      {
        user_id: userId,
        profile_data: profile,
      },
      { onConflict: 'user_id' },
    );

  if (error) {
    console.error('[WOLVEX] Unable to save professional profile:', error);
  }
}

function scheduleDatabaseSave(profile) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    void saveToDatabase(profile);
  }, 150);
}

const interceptedSetItem = function interceptedSetItem(key, value) {
  originalSetItem(key, value);
  if (syncing || key !== KEY || typeof value !== 'string') return;

  try {
    scheduleDatabaseSave(JSON.parse(value));
  } catch {
    // Keep the original localStorage behavior even if the payload is invalid JSON.
  }
};

try {
  Object.defineProperty(localStorage, 'setItem', {
    configurable: true,
    value: interceptedSetItem,
  });
} catch (error) {
  console.warn('[WOLVEX] Professional profile database bridge could not intercept storage writes:', error);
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
