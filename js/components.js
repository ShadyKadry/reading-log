// Small pieces of markup shared by the views.

import { esc } from './ui.js';
import { currentPage, progress, finishEstimate } from './reading.js';
import { fmtDate } from './dates.js';

export const stat = (value, label) =>
  `<div class="stat"><div class="stat-value">${esc(value)}</div><div class="stat-label">${esc(label)}</div></div>`;

export const stars = (n) => (n ? `<span class="stars" role="img" aria-label="${n} of 5 stars">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span>` : '');

/**
 * Single-series column chart. Each column shows its value above it and has a
 * title for hover, so nothing depends on colour alone.
 * items: [{ label, value, title, current }]
 */
export function columns(items, unit = 'pages') {
  const max = Math.max(1, ...items.map((i) => i.value));
  return `<div class="cols" role="img" aria-label="${esc(items.map((i) => `${i.title || i.label}: ${i.value} ${unit}`).join(', '))}">
    ${items.map((i) => `
      <div class="col${i.current ? ' col-today' : ''}" title="${esc(`${i.title || i.label}: ${i.value} ${unit}`)}">
        <span class="col-value">${i.value || ''}</span>
        <span class="col-track"><span class="col-fill" style="height:${(i.value / max) * 100}%"></span></span>
        <span class="col-label">${esc(i.label)}</span>
      </div>`).join('')}
  </div>`;
}

/** "page 120 of 400 · 30%" plus a progress bar. */
export function bookProgress(book, sessions) {
  const page = currentPage(book, sessions);
  const pct = progress(book, sessions);
  if (pct === null) return `<p class="muted small">Page ${page}</p>`;
  return `<div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>
    <p class="muted small">Page ${page} of ${book.pages} · ${pct}%</p>`;
}

export function estimateLine(book, sessions, today) {
  const est = finishEstimate(book, sessions, today);
  if (!est) return book.pages ? '<p class="muted small">Log a few sessions to see when you\'ll finish.</p>' : '';
  if (!est.days) return '';
  const pace = est.pace >= 10 ? Math.round(est.pace) : est.pace.toFixed(1);
  return `<p class="small">At your pace (${pace} pages a day lately) you'll finish around <strong>${fmtDate(est.date)}</strong>.</p>`;
}
