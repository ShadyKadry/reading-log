// App state: one versioned JSON document in localStorage.

const KEY = 'reading-log:v1';
export const SCHEMA_VERSION = 1;

export const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function defaultState() {
  return {
    version: SCHEMA_VERSION,
    settings: { yearGoal: 12, dailyGoal: 10, theme: 'auto' },
    books: [],     // { id, title, author, pages, status, addedAt, startedAt, finishedAt, rating, notes }
    sessions: [],
    updatedAt: 0,  // ms timestamp of the last change, for sync  // { id, bookId, date, fromPage, toPage, pages }
  };
}

/** Validates an imported or stored document and fills in missing fields. */
export function migrate(doc) {
  if (!doc || typeof doc !== 'object' || doc.version !== SCHEMA_VERSION) {
    throw new Error('Not a Reading Log backup (unknown version).');
  }
  const base = defaultState();
  const merged = { ...base, ...doc, settings: { ...base.settings, ...doc.settings } };
  for (const key of ['books', 'sessions']) {
    if (!Array.isArray(merged[key])) throw new Error(`Backup field "${key}" is not a list.`);
  }
  return merged;
}

export function load(storage = globalThis.localStorage) {
  const raw = storage.getItem(KEY);
  if (!raw) return defaultState();
  try {
    return migrate(JSON.parse(raw));
  } catch (err) {
    // Keep the unreadable copy instead of silently overwriting it.
    storage.setItem(`${KEY}:corrupt-${Date.now()}`, raw);
    console.error('Could not read saved data, starting fresh', err);
    return defaultState();
  }
}

export function save(state, storage = globalThis.localStorage) {
  storage.setItem(KEY, JSON.stringify(state));
}

export const exportJSON = (state) => JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2);

export function importJSON(text) {
  const doc = JSON.parse(text);
  delete doc.exportedAt;
  return migrate(doc);
}
