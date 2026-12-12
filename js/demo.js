// Sample data for ?demo. Made-up books, so screenshots show real-looking numbers.

import { defaultState } from './store.js';
import { addDays } from './dates.js';

export function demoState(today) {
  const s = defaultState();
  const year = today.slice(0, 4);
  const add = (id, title, author, pages, status, extra = {}) =>
    s.books.push({ id, title, author, pages, status, addedAt: addDays(today, -90), ...extra });

  add('d1', 'The Night Shift Atlas', 'M. Ortega', 320, 'reading', { startedAt: addDays(today, -12) });
  add('d2', 'Learning Spanish in Small Steps', 'L. Vidal', 210, 'reading', { startedAt: addDays(today, -30) });
  add('d3', 'Quiet Systems', 'R. Adeyemi', 280, 'finished', { startedAt: addDays(today, -60), finishedAt: addDays(today, -20), rating: 4 });
  add('d4', 'A Short History of Clouds', 'H. Brandt', 190, 'finished', { startedAt: addDays(today, -95), finishedAt: addDays(today, -70), rating: 5 });
  add('d5', 'Six Strings, Slowly', 'P. Moreau', 240, 'want');
  add('d6', 'The Long Weekend', 'K. Sato', 350, 'want');

  // Pages for the two current books, skipping some days like real life.
  let p1 = 0; let p2 = 60;
  for (let k = -13; k <= 0; k++) {
    const date = addDays(today, k);
    if (k % 4 !== 2) { s.sessions.push({ id: `a${k}`, bookId: 'd1', date, fromPage: p1, toPage: p1 + 14, pages: 14 }); p1 += 14; }
    if (k % 3 === 0) { s.sessions.push({ id: `b${k}`, bookId: 'd2', date, fromPage: p2, toPage: p2 + 8, pages: 8 }); p2 += 8; }
  }
  // Older sessions so the monthly chart isn't empty.
  for (let k = -95; k < -14; k += 2) {
    const date = addDays(today, k);
    if (date.startsWith(year)) s.sessions.push({ id: `o${k}`, bookId: k < -70 ? 'd4' : 'd3', date, fromPage: 0, toPage: 12, pages: 12 });
  }
  return s;
}
