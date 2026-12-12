import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  currentPage, progress, makeSession, isComplete, streak, stats, finishEstimate, goalStatus, monthlyPages,
} from '../js/reading.js';
import { migrate, defaultState, importJSON, exportJSON } from '../js/store.js';

const book = { id: 'b1', title: 'Dune', pages: 400, status: 'reading' };
const s = (date, fromPage, toPage, bookId = 'b1') => ({ id: date + toPage, bookId, date, fromPage, toPage, pages: toPage - fromPage });

test('pages read are worked out from the page you are on', () => {
  const sessions = [s('2027-01-01', 0, 30)];
  assert.equal(currentPage(book, sessions), 30);
  const next = makeSession(book, sessions, 55, '2027-01-02', 'x');
  assert.deepEqual([next.fromPage, next.toPage, next.pages], [30, 55, 25]);
  assert.throws(() => makeSession(book, sessions, 30, '2027-01-02', 'y'), /already on page 30/);
  // Can't go past the end of the book.
  assert.equal(makeSession(book, sessions, 999, '2027-01-02', 'z').toPage, 400);
});

test('progress and completion', () => {
  assert.equal(progress(book, [s('2027-01-01', 0, 100)]), 25);
  assert.equal(progress({ id: 'b2' }, []), null);
  assert.equal(isComplete(book, [s('2027-01-01', 0, 400)]), true);
  assert.equal(isComplete(book, [s('2027-01-01', 0, 399)]), false);
});

test('streak only counts today once you have read', () => {
  const sessions = [s('2027-01-01', 0, 10), s('2027-01-02', 10, 20), s('2027-01-03', 20, 30)];
  assert.equal(streak(sessions, '2027-01-03'), 3);
  assert.equal(streak(sessions, '2027-01-04'), 3); // not read yet today: still alive
  assert.equal(streak(sessions, '2027-01-05'), 0); // missed a whole day
});

test('stats for the home screen', () => {
  const books = [
    { ...book, status: 'finished', finishedAt: '2027-01-02' },
    { id: 'old', status: 'finished', finishedAt: '2026-12-30' },
  ];
  const sessions = [s('2026-12-31', 0, 50), s('2027-01-02', 50, 80), s('2027-01-03', 80, 100)];
  const st = stats(books, sessions, '2027-01-03');
  assert.equal(st.week, 100);
  assert.equal(st.year, 50);
  assert.equal(st.month, 50);
  assert.equal(st.finishedThisYear, 1);
  assert.equal(st.daysReadThisWeek, 3);
  assert.equal(st.last7.length, 7);
});

test('finish estimate uses the last 14 days of this book only', () => {
  // Reading it for 2 weeks: 140 pages / 14 days = 10/day; 260 left = 26 days.
  const sessions = [s('2027-01-01', 0, 20), s('2027-01-10', 20, 140), s('2027-01-12', 0, 500, 'other')];
  const est = finishEstimate(book, sessions, '2027-01-14');
  assert.equal(est.days, 26);
  assert.equal(est.date, '2027-02-09');
  // Started 5 days ago: averaged over those 5 days, not 14. 100/5 = 20/day, 300 left.
  assert.equal(finishEstimate(book, [s('2027-01-10', 0, 100)], '2027-01-14').days, 15);
  // Started today: at least 3 days, so 60 pages today isn't read as 60/day.
  assert.equal(finishEstimate(book, [s('2027-01-14', 0, 60)], '2027-01-14').pace, 20);
  assert.equal(finishEstimate(book, [s('2026-11-01', 0, 10)], '2027-01-14'), null);
});

test('goal status: ahead or behind the yearly pace', () => {
  const mid = goalStatus(12, 6, '2027-07-02'); // day 183 of 365
  assert.ok(Math.abs(mid.diff) < 0.05);
  assert.ok(goalStatus(12, 0, '2027-03-01').diff < -1.5);
  assert.equal(goalStatus(0, 3, '2027-03-01'), null);
  // Started using the app on 1 December: about one book expected by the 31st.
  assert.ok(goalStatus(12, 0, '2027-12-31', '2027-12-01').expected < 1.1);
});

test('monthly pages', () => {
  const m = monthlyPages([s('2027-01-05', 0, 10), s('2027-03-01', 10, 40), s('2026-03-01', 0, 99)], 2027);
  assert.deepEqual([m[0], m[1], m[2]], [10, 0, 30]);
});

test('backups round-trip and reject other files', () => {
  const st = defaultState();
  st.books.push(book);
  assert.deepEqual(importJSON(exportJSON(st)).books, [book]);
  assert.throws(() => migrate({ version: 9 }), /Not a Reading Log backup/);
  assert.throws(() => migrate({ version: 1, books: 'x' }), /not a list/);
});
