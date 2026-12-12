// Settings: yearly goal, theme, backup, reset.

import { download, onAction, onForm, toast } from '../ui.js';
import { defaultState, exportJSON, importJSON } from '../store.js';

export function render(root, ctx) {
  const { state } = ctx;
  root.innerHTML = `
    <h1>Settings</h1>
    <section class="card">
      <form class="form" data-form="prefs">
        <div class="form-row">
          <label>Books per year (0 = no goal)<input type="number" name="yearGoal" min="0" max="365" value="${state.settings.yearGoal}"></label>
          <label>Theme<select name="theme">
            ${['auto', 'dark', 'light'].map((t) => `<option value="${t}"${state.settings.theme === t ? ' selected' : ''}>${t === 'auto' ? 'Same as device' : t[0].toUpperCase() + t.slice(1)}</option>`).join('')}
          </select></label>
        </div>
        <div class="buttons"><button class="btn btn-primary">Save</button></div>
      </form>
    </section>

    <section class="card">
      <h2>Your data</h2>
      <p class="small">Everything stays in this browser. There's no account and nothing is sent anywhere. Export a backup now and then, and to move to another device.</p>
      <div class="buttons">
        <button class="btn" data-action="export">Export backup</button>
        <label class="btn">Import backup<input type="file" accept="application/json,.json" data-import hidden></label>
        <button class="btn btn-danger" data-action="reset">Delete everything</button>
      </div>
      ${ctx.demo ? '<p class="small muted">Demo mode: changes here aren\'t saved.</p>' : ''}
    </section>

    <section class="card">
      <h2>About</h2>
      <p class="small">Reading Log v1.0. Log the page you're on and it works out the rest. Made to go with
        <a href="https://shadykadry.github.io/shift-rhythm/">Shift Rhythm</a>, whose Reading habit covers the daily minimum.
        <a href="https://github.com/ShadyKadry/reading-log">Source on GitHub</a> (MIT).</p>
    </section>
  `;

  onForm(root, {
    prefs: (v) => ctx.update((s) => { s.settings.yearGoal = v.yearGoal ?? 0; s.settings.theme = v.theme; }, 'Saved'),
  });
  onAction(root, {
    export: () => download(`reading-log-backup-${ctx.today()}.json`, exportJSON(state)),
    reset: () => {
      if (confirm('Delete all books and reading sessions on this device? Export a backup first if you might want them.')) {
        ctx.replace(defaultState(), 'Everything deleted');
      }
    },
  });
  root.querySelector('[data-import]').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const next = importJSON(await file.text());
      if (confirm(`Replace what's here with the backup (${next.books.length} books)?`)) ctx.replace(next, 'Backup restored');
    } catch (err) {
      toast(`Couldn't import: ${err.message}`);
    }
  });
}
