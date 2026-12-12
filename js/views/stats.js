// Stats: pages per month for a year and the books you finished.

import { esc, onAction } from '../ui.js';
import { monthlyPages } from '../reading.js';
import { columns, stat, stars } from '../components.js';
import { daysBetween, fmtDate } from '../dates.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
let year = null; // survives re-renders

export function render(root, ctx) {
  const { state } = ctx;
  const today = ctx.today();
  const thisYear = Number(today.slice(0, 4));
  year ??= thisYear;
  const years = [...new Set([thisYear, ...state.sessions.map((s) => Number(s.date.slice(0, 4))),
    ...state.books.filter((b) => b.finishedAt).map((b) => Number(b.finishedAt.slice(0, 4)))])].sort((a, b) => b - a);

  const months = monthlyPages(state.sessions, year);
  const total = months.reduce((a, b) => a + b, 0);
  const finished = state.books
    .filter((b) => b.status === 'finished' && b.finishedAt?.startsWith(`${year}-`))
    .sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
  const readingDays = new Set(state.sessions.filter((s) => s.date.startsWith(`${year}-`)).map((s) => s.date)).size;
  const rated = finished.filter((b) => b.rating);

  root.innerHTML = `
    <div class="row"><h1>Stats</h1>
      <div class="buttons">${years.map((y) => `<button class="btn btn-small${y === year ? ' btn-primary' : ''}" data-action="year" data-y="${y}" aria-pressed="${y === year}">${y}</button>`).join('')}</div>
    </div>
    <div class="stats">
      ${stat(total.toLocaleString('en-GB'), 'pages')}
      ${stat(finished.length, 'books finished')}
      ${stat(readingDays, 'days with reading')}
      ${stat(rated.length ? (rated.reduce((a, b) => a + b.rating, 0) / rated.length).toFixed(1) : '–', 'average rating')}
    </div>
    <section class="card">
      <h2>Pages per month, ${year}</h2>
      ${columns(months.map((v, i) => ({ label: MONTHS[i], title: `${MONTHS[i]} ${year}`, value: v, current: year === thisYear && i === Number(today.slice(5, 7)) - 1 })))}
      <details><summary>As a table</summary>
        <table class="table"><thead><tr><th>Month</th><th>Pages</th></tr></thead>
        <tbody>${months.map((v, i) => `<tr><td>${MONTHS[i]}</td><td>${v}</td></tr>`).join('')}</tbody></table>
      </details>
    </section>
    <section class="card">
      <h2>Finished in ${year}</h2>
      ${finished.length ? `<ol class="list">${finished.map((b) => `
        <li><div class="row"><div><h3>${esc(b.title)}</h3><p class="muted small">${esc(b.author || '')}</p></div>
          <div class="small" style="text-align:right">${fmtDate(b.finishedAt)}${b.startedAt && b.startedAt <= b.finishedAt ? `<br><span class="muted">${daysBetween(b.startedAt, b.finishedAt) + 1} days</span>` : ''}<br>${stars(b.rating)}</div></div></li>`).join('')}</ol>`
        : '<p class="empty">No finished books this year yet.</p>'}
    </section>
  `;

  onAction(root, { year: (el) => { year = Number(el.dataset.y); ctx.update(() => {}); } });
}
