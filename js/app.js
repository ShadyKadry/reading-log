// App shell: state, routing, theme, rendering.

import { load, save } from './store.js';
import { localTodayISO } from './dates.js';
import { toast } from './ui.js';
import { demoState } from './demo.js';
import * as now from './views/now.js';
import * as books from './views/books.js';
import * as stats from './views/stats.js';
import * as settings from './views/settings.js';

const views = { now, books, stats, settings };
// ?demo shows sample data and never saves, so your own data is untouched.
const DEMO = new URLSearchParams(location.search).has('demo');
const state = DEMO ? demoState(localTodayISO()) : load();
const persist = (s) => { if (!DEMO) save(s); };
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
  /** Mutate state, persist, re-render. */
  update(mutator, message) {
    mutator(state);
    persist(state);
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

window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
// The date can change while the app stays open (night shifts!).
let lastDay = localTodayISO();
setInterval(() => {
  const typing = document.activeElement?.matches('input, textarea, select');
  if (localTodayISO() !== lastDay && !typing) { lastDay = localTodayISO(); render(); }
}, 60_000);

applyTheme();
render();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('Service worker not registered', err));
}
