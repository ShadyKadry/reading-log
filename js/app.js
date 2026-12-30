// App shell: state, routing, theme, rendering.

import { load, save, migrate } from './store.js';
import * as sync from './sync.js';
import { reportSync } from './sync-alert.js';
import { safeSave } from './safe-save.js';
import { baseStore } from './merge.js';
import { localTodayISO } from './dates.js';
import { toast } from './ui.js';
import { demoState } from './demo.js';
import * as now from './views/now.js';
import * as books from './views/books.js';
import * as stats from './views/stats.js';
import * as settings from './views/settings.js';

const views = { now, books, stats, settings };
const SYNC_FILE = 'reading-log.json';
// ?demo shows sample data and never saves, so your own data is untouched.
const DEMO = new URLSearchParams(location.search).has('demo');
const state = DEMO ? demoState(localTodayISO()) : load();
const persist = (s) => { if (!DEMO) safeSave(() => save(s)); };
if (DEMO) document.body.classList.add('demo');
const main = document.getElementById('app');

const currentRoute = () => {
  const route = location.hash.replace(/^#\/?/, '');
  return views[route] ? route : 'now';
};

// Everything a view needs. Views never touch localStorage directly.
const ctx = {
  state,
  demo: DEMO,
  today: () => localTodayISO(),
  render: () => render(),
  /** Mutate state, persist, re-render. */
  update(mutator, message) {
    mutator(state);
    state.updatedAt = Math.max(Date.now(), (state.updatedAt || 0) + 1);
    persist(state);
    scheduleSync();
    applyTheme();
    render();
    if (message) toast(message);
  },
  /** Swap in a whole new state (import / reset). */
  replace(next, message) {
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, next);
    ctx.update(() => {}, message);
  },
  /** Sync status for Settings: { on, busy, lastOk, error }. */
  syncStatus: () => ({ on: Boolean(!DEMO && sync.sharedConfig()), ...syncState }),
  syncNow: () => syncNow(),
};

function applyTheme() {
  document.documentElement.dataset.theme = state.settings.theme || 'auto';
}

function render() {
  const route = currentRoute();
  for (const link of document.querySelectorAll('.nav a')) {
    link.toggleAttribute('aria-current', link.getAttribute('href') === `#/${route}`);
  }
  // A fresh element per render, so event listeners never pile up.
  const section = document.createElement('section');
  section.className = `view view-${route}`;
  views[route].render(section, ctx);
  main.replaceChildren(section);
}

// Sync through Shift Rhythm's connection (see sync.js): on start, when the
// app comes back to the front, and a few seconds after each change.
const syncState = { busy: false, lastOk: null, error: null };
const joinSync = sync.joinTracker(SYNC_FILE);
const syncBase = baseStore(SYNC_FILE);
let syncTimer = null;
function scheduleSync() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => syncNow({ quiet: true }), 4000);
}
async function syncNow({ quiet = false } = {}) {
  const config = DEMO ? null : sync.sharedConfig();
  if (!config || syncState.busy) return;
  syncState.busy = true;
  try {
    await syncBase.ready;
    const join = joinSync.needed(config);
    const { action, remote, base } = await sync.syncOnce(SYNC_FILE, config, state, fetch, { join, base: syncBase.get() });
    if (action === 'pull' || action === 'merge') {
      const next = migrate(remote);
      if (join) joinSync.done(config, state);
      for (const key of Object.keys(state)) delete state[key];
      Object.assign(state, next);
      persist(state);
      applyTheme();
      if (!quiet) toast(action === 'merge' ? 'Synced: combined the changes from both devices' : 'Synced: loaded newer data from your other device');
    } else if (!quiet) {
      toast(action === 'push' ? 'Synced: uploaded this device’s changes' : 'Already in sync');
    }
    if (join && action !== 'pull') joinSync.done(config);
    syncBase.set(base);
    if (action === 'merge') scheduleSync();
    syncState.lastOk = Date.now();
    reportSync(SYNC_FILE, null);
    syncState.error = null;
  } catch (err) {
    syncState.error = err.code === 'locked' || err.code === 'wrong-passphrase'
      ? 'The synced data needs Shift Rhythm’s passphrase. Enter it in Shift Rhythm → Settings → Sync on this device.'
      : err.message;
    if (!quiet) toast(`Sync failed: ${syncState.error}`);
    reportSync(SYNC_FILE, err);
    console.warn('Sync failed', err);
  } finally {
    syncState.busy = false;
    const typing = document.activeElement?.matches('input, textarea, select');
    if (!typing) render();
  }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow({ quiet: true }); });

window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
// The date can change while the app stays open (night shifts!).
let lastDay = localTodayISO();
setInterval(() => {
  const typing = document.activeElement?.matches('input, textarea, select');
  if (localTodayISO() !== lastDay && !typing) { lastDay = localTodayISO(); render(); }
}, 60_000);

applyTheme();
render();
syncNow({ quiet: true });

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('Service worker not registered', err));
}
