import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streakInfo, dailyGoal, goalDaysInRow, timerLeft, milestone, pagesOn } from '../js/reading.js';
import { addDays } from '../js/dates.js';

const s = (date, pages) => ({ id: date + pages, bookId: 'b', date, fromPage: 0, toPage: pages, pages });
const run = (start, n, skip = [], pages = 12) => Array.from({ length: n }, (_, k) => k).filter((k) => !skip.includes(k)).map((k) => s(addDays(start, k), pages));

test('streak keeps going until the day is over', () => {
  const ss = run('2026-12-10', 5);
  assert.equal(streakInfo(ss, '2026-12-14').current, 5);
  const t = streakInfo(ss, '2026-12-15');
  assert.equal(t.current, 5);
  assert.equal(t.atRisk, true);
  assert.equal(streakInfo(ss, '2026-12-16').current, 0);
});

test('a freeze covers a missed day after 7 in a row', () => {
  const t = streakInfo(run('2026-12-01', 10, [7]), '2026-12-10');
  assert.equal(t.current, 9);
  assert.ok(t.frozen.has('2026-12-08'));
  assert.equal(streakInfo(run('2026-11-01', 30), '2026-11-30').freezes, 2);
});

test('daily goal', () => {
  const ss = [s('2026-12-19', 4), s('2026-12-19', 3)];
  assert.equal(pagesOn(ss, '2026-12-19'), 7);
  assert.deepEqual(dailyGoal(ss, '2026-12-19', 10), { pages: 7, goal: 10, left: 3, met: false, pct: 70 });
  assert.equal(dailyGoal(ss, '2026-12-19', 5).met, true);
  assert.equal(dailyGoal([], '2026-12-19', 0).goal, 10);
});

test('goal days in a row', () => {
  const ss = [...run('2026-12-15', 4), s('2026-12-16', 0)];
  assert.equal(goalDaysInRow(run('2026-12-15', 4), '2026-12-18', 10), 4);
  assert.equal(goalDaysInRow(run('2026-12-15', 4, [], 5), '2026-12-18', 10), 0);
  assert.ok(ss);
});

test('timer and milestones', () => {
  assert.equal(timerLeft({ start: 0, minutes: 10 }, 60_000), 540);
  assert.equal(timerLeft({ start: 0, minutes: 10 }, 700_000), 0);
  assert.equal(timerLeft(null), null);
  assert.equal(milestone(30), 30);
  assert.equal(milestone(31), null);
});
