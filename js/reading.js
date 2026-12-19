// Reading logic. Pure functions, no DOM, so it's all testable in Node.
//
// A session is "I'm now on page X" on a date. Pages read = X minus where you
// were before, so you never have to do the subtraction yourself.

import { addDays, dayIndex, daysBetween } from './dates.js';

export const STATUSES = {
  reading: 'Reading',
  want: 'Want to read',
  finished: 'Finished',
  dropped: 'Dropped',
};

const sessionsOf = (bookId, sessions) => sessions.filter((s) => s.bookId === bookId);

/** The page you're on in a book (0 before the first session). */
export function currentPage(book, sessions) {
  return sessionsOf(book.id, sessions).reduce((max, s) => Math.max(max, s.toPage), book.startPage || 0);
}

/** 0–100, or null when the book has no page count. */
export function progress(book, sessions) {
  if (!book.pages) return null;
  return Math.min(100, Math.round((currentPage(book, sessions) / book.pages) * 100));
}

/**
 * Builds a session for "now on page toPage". Throws a message meant for the
 * user when the page doesn't move forward.
 */
export function makeSession(book, sessions, toPage, date, id) {
  const from = currentPage(book, sessions);
  const page = Math.round(Number(toPage));
  if (!Number.isFinite(page) || page <= from) {
    throw new Error(`You're already on page ${from}. Enter the page you're on now.`);
  }
  const to = book.pages ? Math.min(page, book.pages) : page;
  return { id, bookId: book.id, date, fromPage: from, toPage: to, pages: to - from };
}

export const isComplete = (book, sessions) => Boolean(book.pages) && currentPage(book, sessions) >= book.pages;

/** { "2027-01-04": pages } */
export function pagesByDay(sessions) {
  const out = {};
  for (const s of sessions) out[s.date] = (out[s.date] || 0) + s.pages;
  return out;
}

/**
 * Days in a row with some reading. Today only counts once you've read, so
 * the streak doesn't break before the day is over.
 */
export function streak(sessions, today) {
  const byDay = pagesByDay(sessions);
  let day = byDay[today] ? today : addDays(today, -1);
  let n = 0;
  while (byDay[day]) { n += 1; day = addDays(day, -1); }
  return n;
}

const sumBetween = (byDay, fromIso, toIso) =>
  Object.entries(byDay).reduce((sum, [iso, p]) => (iso >= fromIso && iso <= toIso ? sum + p : sum), 0);

/** The numbers on the home screen. */
export function stats(books, sessions, today) {
  const byDay = pagesByDay(sessions);
  const year = today.slice(0, 4);
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  return {
    streak: streak(sessions, today),
    week: sumBetween(byDay, last7[0], today),
    daysReadThisWeek: last7.filter((d) => byDay[d]).length,
    month: sumBetween(byDay, `${today.slice(0, 7)}-01`, today),
    year: sumBetween(byDay, `${year}-01-01`, today),
    finishedThisYear: books.filter((b) => b.status === 'finished' && b.finishedAt?.startsWith(year)).length,
    last7: last7.map((iso) => ({ iso, pages: byDay[iso] || 0 })),
  };
}

/**
 * When you'll finish at your recent pace: pages read in this book over the
 * last 14 days, per day. A book you only started recently is averaged over
 * the days since you started (at least 3, so one long first session doesn't
 * promise too much). Null if you haven't read it lately.
 */
export function finishEstimate(book, sessions, today, windowDays = 14) {
  if (!book.pages) return null;
  const from = addDays(today, -(windowDays - 1));
  const recent = sessionsOf(book.id, sessions).filter((s) => s.date >= from && s.date <= today);
  const first = recent.reduce((min, s) => (s.date < min ? s.date : min), today);
  const span = Math.min(windowDays, Math.max(3, daysBetween(first, today) + 1));
  const pace = recent.reduce((sum, s) => sum + s.pages, 0) / span;
  const remaining = book.pages - currentPage(book, sessions);
  if (remaining <= 0) return { pace, days: 0, date: today };
  if (pace <= 0) return null;
  const days = Math.ceil(remaining / pace);
  return { pace, days, date: addDays(today, days) };
}

/**
 * Ahead/behind the yearly book goal, as books. Positive = ahead. Counts from
 * `since` (when you started using the app) if that's later than 1 January, so
 * starting in December doesn't put you 11 books behind.
 */
export function goalStatus(goal, finished, today, since = null) {
  if (!goal) return null;
  const year = Number(today.slice(0, 4));
  const yearStart = dayIndex(`${year}-01-01`);
  const length = dayIndex(`${year + 1}-01-01`) - yearStart;
  const start = since ? Math.max(yearStart, dayIndex(since)) : yearStart;
  const expected = (goal * Math.max(0, dayIndex(today) - start + 1)) / length;
  return { expected, diff: finished - expected };
}

/** Pages per month of a year, for the Stats chart. */
export function monthlyPages(sessions, year) {
  const months = Array(12).fill(0);
  for (const s of sessions) {
    if (s.date.startsWith(`${year}-`)) months[Number(s.date.slice(5, 7)) - 1] += s.pages;
  }
  return months;
}

// ---- Daily reading (Duolingo style) ----------------------------------------

export const DEFAULT_DAILY_GOAL = 10; // pages
export const FREEZE_EVERY = 7;
export const MAX_FREEZES = 2;
export const MILESTONES = [3, 7, 14, 30, 50, 100, 150, 200, 365, 500, 1000];

/** Pages read on one day. */
export const pagesOn = (sessions, iso) => sessions.reduce((sum, s) => (s.date === iso ? sum + s.pages : sum), 0);

/**
 * The reading streak with freezes: any reading keeps it going; every 7 days
 * in a row earns a freeze (hold 2) that covers a missed day automatically.
 * Today only counts once you've read, and not reading yet doesn't break it.
 * Returns { current, best, freezes, frozen: Set, readToday, atRisk }.
 */
export function streakInfo(sessions, today) {
  const byDay = pagesByDay(sessions);
  const days = Object.keys(byDay).filter((d) => byDay[d] > 0 && d <= today).sort();
  const out = { current: 0, best: 0, freezes: 0, frozen: new Set(), readToday: Boolean(byDay[today] > 0), atRisk: false };
  if (!days.length) return out;
  let streak = 0;
  let since = 0;
  let freezes = 0;
  for (let d = days[0]; d <= today; d = addDays(d, 1)) {
    if (byDay[d] > 0) {
      streak += 1;
      since += 1;
      if (since >= FREEZE_EVERY) { since = 0; freezes = Math.min(MAX_FREEZES, freezes + 1); }
    } else if (d !== today) {
      if (streak > 0 && freezes > 0) { freezes -= 1; out.frozen.add(d); } else { streak = 0; since = 0; }
    }
    out.best = Math.max(out.best, streak);
  }
  return { ...out, current: streak, freezes, atRisk: streak > 0 && !out.readToday };
}

/** Today's goal: { pages, goal, left, met, pct }. */
export function dailyGoal(sessions, today, goal = DEFAULT_DAILY_GOAL) {
  const pages = pagesOn(sessions, today);
  const g = Math.max(1, Number(goal) || DEFAULT_DAILY_GOAL);
  return { pages, goal: g, left: Math.max(0, g - pages), met: pages >= g, pct: Math.min(100, Math.round((pages / g) * 100)) };
}

/** Days in a row (ending today or yesterday) on which the daily goal was met. */
export function goalDaysInRow(sessions, today, goal = DEFAULT_DAILY_GOAL) {
  const byDay = pagesByDay(sessions);
  let day = (byDay[today] || 0) >= goal ? today : addDays(today, -1);
  let n = 0;
  while ((byDay[day] || 0) >= goal) { n += 1; day = addDays(day, -1); }
  return n;
}

export const milestone = (n) => (MILESTONES.includes(n) ? n : null);

/** A reading timer: { start (ms), minutes, bookId } -> seconds left (0 when done). */
export const timerLeft = (timer, now = Date.now()) => (timer ? Math.max(0, Math.round((timer.start + timer.minutes * 60_000 - now) / 1000)) : null);
