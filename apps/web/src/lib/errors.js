// Supabase does NOT return Error instances from PostgREST calls: the `error`
// field of `{ data, error }` is `JSON.parse(responseBody)`, i.e. a plain object
// shaped `{ message, details, hint, code }`. Checking `err instanceof Error`
// therefore throws away the real reason for every database failure, so all
// error text in the app must go through the helpers below instead.

const GENERIC = 'Something went wrong. Please try again.';

/** Postgres / PostgREST / Storage codes we can explain in plain language. */
const DUPLICATE = '23505';
const NOT_NULL = '23502';
const FOREIGN_KEY = '23503';
const CHECK_VIOLATION = '23514';
const RLS_DENIED = '42501';
const NO_ROWS = 'PGRST116';
const UNKNOWN_COLUMN = 'PGRST204';

export function errorCode(err) {
  if (!err || typeof err !== 'object') return '';
  return String(err.code ?? err.statusCode ?? '');
}

/** Every text field an error may carry, lowercased, for keyword matching. */
export function errorText(err) {
  if (!err || typeof err !== 'object') return String(err ?? '').toLowerCase();
  return [err.message, err.details, err.hint, err.error, err.error_description]
    .filter((part) => typeof part === 'string' && part)
    .join(' ')
    .toLowerCase();
}

/**
 * Best-effort human message for anything that can be thrown or returned by
 * Supabase: Error instances, PostgREST plain objects, Storage errors, strings.
 */
export function errorMessage(err, fallback = GENERIC) {
  if (!err) return fallback;
  if (typeof err === 'string') return err || fallback;

  const code = errorCode(err);
  const raw = typeof err.message === 'string' && err.message.trim() ? err.message.trim() : '';
  const text = errorText(err);

  if (text.includes('failed to fetch') || text.includes('networkerror') || code === '0') {
    return 'Could not reach the server. Check your connection and try again.';
  }
  if (text.includes('jwt expired') || text.includes('invalid jwt') || text.includes('token is expired')) {
    return 'Your session expired. Please sign in again.';
  }
  if (code === RLS_DENIED || text.includes('row-level security') || text.includes('permission denied')) {
    return `You do not have permission to save this (${raw || 'row level security'}).`;
  }
  if (code === NO_ROWS) {
    return 'The record could not be read back after saving. Refresh and check if it was saved.';
  }
  if (code === UNKNOWN_COLUMN) {
    return `The database is missing a column this form needs (${raw || 'schema mismatch'}).`;
  }
  if (code === NOT_NULL) return `A required field was empty (${raw || 'not-null violation'}).`;
  if (code === FOREIGN_KEY) return `A linked record is missing (${raw || 'foreign key violation'}).`;
  if (code === CHECK_VIOLATION) return `A value was rejected by the database (${raw || 'check violation'}).`;

  return raw || fallback;
}

/** True when the failure is a unique-constraint clash on `column`. */
export function isDuplicate(err, column) {
  if (errorCode(err) !== DUPLICATE) return false;
  if (!column) return true;
  return errorText(err).includes(column.toLowerCase());
}
