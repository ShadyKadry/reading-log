// Now: today's reading goal and streak, a reading timer, what you're reading
// (log a session), and the week at a glance.

import { esc, onAction, onForm, toast } from '../ui.js';
import { uid } from '../store.js';
import {
  currentPage, makeSession, isComplete, stats, goalStatus, streakInfo, dailyGoal, goalDaysInRow, milestone, timerLeft,
  DEFAULT_DAILY_GOAL, FREEZE_EVERY, MAX_FREEZES,
} from '../reading.js';
import { fmtDate } from '../dates.js';
import { stat, columns, bookProgress, estimateLine } from '../components.js';

// The reading timer lives on this device only (not synced): { start, minutes, bookId }.
const TIMER_KEY = 'reading-log:timer';
const getTimer = () => {
  try {
    return JSON.parse(localStorage.getItem(TIMER_KEY)) || null;
  } catch {
    return null;
  }
};
const setTimer = (t) => (t ? localStorage.setItem(TIMER_KEY, JSON.stringify(t)) : localStorage.removeItem(TIMER_KEY));
let tickHandle = null;

const goalOf = (state) => state.settings.dailyGoal || DEFAULT_DAILY_GOAL;

/** A short full-screen "🔥 12" / "🎯 Goal!" after logging. */
function celebrate(big, line, special = false) {
  const el = document.getElementById('celebrate');
  if (!el) return;
  el.innerHTML = `<div class="celebrate-box${special ? ' milestone' : ''}"><div class="celebrate-big">${big}</div><div>${esc(line)}</div></div>`;
  el.hidden = false;
  el.onclick = () => { el.hidden = true; };
  clearTimeout(celebrate.t);
  celebrate.t = setTimeout(() => { el.hidden = true; }, special ? 3500 : 2400);
}

/** Logs "now on page X"; finishes the book when you reach the end. */
export function logPage(ctx, bookId, toPage) {
  const { state } = ctx;
  const today = ctx.today();
  const book = state.books.find((b) => b.id === bookId);
  const before = { goal: dailyGoal(state.sessions, today, goalOf(state)), streak: streakInfo(state.sessions, today) };
  let session;
  try {
    session = makeSession(book, state.sessions, toPage, today, uid());
  } catch (err) {
    toast(err.message);
    return;
  }
  setTimer(null);
  ctx.update((s) => {
    s.sessions.push(session);
    if (isComplete(book, s.sessions)) {
      book.status = 'finished';
      book.finishedAt = today;
    }
  });
  const goal = dailyGoal(state.sessions, today, goalOf(state));
  const st = streakInfo(state.sessions, today);
  if (book.status === 'finished') {
    const n = stats(state.books, state.sessions, today).finishedThisYear;
    celebrate('📚', `Finished ${book.title}! That's ${n} this year.`, true);
  } else if (!before.streak.readToday && milestone(st.current)) {
    celebrate(`🔥 ${st.current}`, `${st.current}-day reading streak!`, true);
  } else if (!before.goal.met && goal.met) {
    celebrate('🎯', `Daily goal done: ${goal.pages} pages today. 🔥 ${st.current}`);
  } else if (!before.streak.readToday) {
    celebrate(`🔥 ${st.current}`, st.current === 1 ? 'Day one. See you tomorrow.' : `${st.current} days in a row`);
  } else {
    toast(`+${session.pages} pages. You're on page ${session.toPage}.`);
  }
}

function todayCard(state, today) {
  const goal = dailyGoal(state.sessions, today, goalOf(state));
  const st = streakInfo(state.sessions, today);
  const inRow = goalDaysInRow(state.sessions, today, goal.goal);
  const reading = state.books.filter((b) => b.status === 'reading');
  const timer = getTimer();
  const left = timerLeft(timer);
  const message = goal.met
    ? `Goal done${goal.pages > goal.goal ? `, and ${goal.pages - goal.goal} extra` : ''}. ${inRow > 1 ? `${inRow} goal days in a row.` : 'Nice.'}`
    : st.atRisk ? `Read a page today to keep your ${st.current}-day streak${st.freezes ? ` (or a freeze covers it, you have ${st.freezes})` : ''}.`
    : goal.pages ? `${goal.left} page${goal.left === 1 ? '' : 's'} to go.`
    : 'Ten minutes is enough. Start the timer, read, then log your page.';

  return `<section class="card today-card${goal.met ? ' met' : ''}">
    <div class="row"><h2><span class="flame${st.readToday ? '' : ' flame-off'}" aria-hidden="true">🔥</span> ${st.current ? `${st.current}-day streak` : 'Read today'}</h2>
      <span class="small muted" title="Every ${FREEZE_EVERY} days in a row earns a freeze (hold up to ${MAX_FREEZES}). A missed day uses one, so a rough shift week doesn't break the streak.">❄️ ${st.freezes} · best ${st.best}</span></div>
    <div class="goal-line"><strong>${goal.pages}</strong><span class="muted"> / ${goal.goal} pages today</span>${goal.met ? ' 🎯' : ''}</div>
    <div class="bar goal-bar"><span style="width:${goal.pct}%"></span></div>
    <p class="small ${st.atRisk && !goal.met ? 'risk' : 'muted'}">${message}</p>
    ${timer ? `<div class="timer" data-timer>
        <div class="timer-clock" data-clock>${left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '0:00'}</div>
        <p class="small" data-timer-text>${left ? 'Reading… put the phone down. 📖' : 'Time’s up! What page are you on?'}</p>
        <div class="buttons"><button class="btn btn-small" data-action="timer-stop">${left ? 'Stop' : 'Close'}</button></div>
      </div>`
      : reading.length ? `<div class="buttons timer-start">
        <button class="btn btn-primary" data-action="timer" data-min="10">📖 Read for 10 min</button>
        <button class="btn btn-small" data-action="timer" data-min="5">5 min</button>
        <button class="btn btn-small" data-action="timer" data-min="20">20 min</button>
      </div>` : ''}
  </section>`;
}

export function render(root, ctx) {
  const { state } = ctx;
  const today = ctx.today();
  const st = stats(state.books, state.sessions, today);
  // The goal counts from your first book, so a new start isn't "behind".
  const since = state.books.map((b) => b.addedAt).filter(Boolean).sort()[0] || today;
  const goal = goalStatus(state.settings.yearGoal, st.finishedThisYear, today, since);
  const reading = state.books.filter((b) => b.status === 'reading');
  const next = state.books.filter((b) => b.status === 'want').slice(0, 3);
  const daily = goalOf(state);

  const goalPill = !goal ? '' : goal.diff >= -0.5
    ? '<span class="pill pill-ok">on track</span>'
    : `<span class="pill pill-warn">${Math.ceil(-goal.diff)} behind</span>`;

  root.innerHTML = `
    <h1>Reading</h1>
    ${todayCard(state, today)}

    ${reading.length ? reading.map((b) => `
      <article class="card">
        <div class="row"><div><h2>${esc(b.title)}</h2>${b.author ? `<p class="muted small">${esc(b.author)}</p>` : ''}</div></div>
        ${bookProgress(b, state.sessions)}
        ${estimateLine(b, state.sessions, today)}
        <form class="inline-form" data-form="log" data-id="${b.id}">
          <label>Now on page<input type="number" name="page" inputmode="numeric" min="${currentPage(b, state.sessions) + 1}" ${b.pages ? `max="${b.pages}"` : ''} required></label>
          <button class="btn btn-primary">Save</button>
          <button type="button" class="btn btn-small" data-action="plus" data-id="${b.id}" data-n="10">+10</button>
          <button type="button" class="btn btn-small" data-action="plus" data-id="${b.id}" data-n="25">+25</button>
        </form>
      </article>`).join('') : `
      <div class="card empty">
        <p>Nothing on the go.</p>
        ${next.length ? '<p>Start one of these:</p>' : '<p><a href="#/books">Add a book</a> to log what you read.</p>'}
        ${next.map((b) => `<p><button class="btn" data-action="start" data-id="${b.id}">Start ${esc(b.title)}</button></p>`).join('')}
      </div>`}

    <div class="stats">
      ${stat(st.week, `pages in 7 days · ${st.daysReadThisWeek}/7 days`)}
      <div class="stat"><div class="stat-value">${st.finishedThisYear}${state.settings.yearGoal ? `<span class="muted small"> / ${state.settings.yearGoal}</span>` : ''}</div>
        <div class="stat-label">books this year ${goalPill}</div></div>
    </div>

    <section class="card">
      <h2>Last 7 days</h2>
      ${columns(st.last7.map((d) => ({ label: `${fmtDate(d.iso, { weekday: 'narrow' })}${d.pages >= daily ? ' ✓' : ''}`, title: fmtDate(d.iso), value: d.pages, current: d.iso === today })))}
      <p class="muted small">✓ = daily goal (${daily} pages) met · ${st.month} pages this month · ${st.year} this year</p>
    </section>
  `;

  // Keep the timer clock ticking without re-rendering the page.
  clearInterval(tickHandle);
  if (getTimer()) {
    tickHandle = setInterval(() => {
      const clock = root.querySelector('[data-clock]');
      if (!clock || !root.isConnected) { clearInterval(tickHandle); return; }
      const left = timerLeft(getTimer());
      if (left === null) { clearInterval(tickHandle); return; }
      clock.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      if (left === 0) {
        clearInterval(tickHandle);
        root.querySelector('[data-timer-text]').textContent = 'Time’s up! What page are you on?';
        root.querySelector('[data-action="timer-stop"]').textContent = 'Close';
        navigator.vibrate?.([200, 100, 200]);
        const input = root.querySelector(`[data-form="log"][data-id="${getTimer()?.bookId}"] input[name="page"]`) || root.querySelector('[data-form="log"] input[name="page"]');
        input?.focus();
        input?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    }, 1000);
  }

  onForm(root, {
    log: (values, form) => logPage(ctx, form.dataset.id, values.page),
  });
  onAction(root, {
    plus: (el) => {
      const book = state.books.find((b) => b.id === el.dataset.id);
      logPage(ctx, book.id, currentPage(book, state.sessions) + Number(el.dataset.n));
    },
    start: (el) => ctx.update((s) => {
      const book = s.books.find((b) => b.id === el.dataset.id);
      book.status = 'reading';
      book.startedAt ||= today;
    }, 'Started. Log the page you get to.'),
    timer: (el) => {
      setTimer({ start: Date.now(), minutes: Number(el.dataset.min), bookId: reading[0]?.id ?? null });
      ctx.render();
    },
    'timer-stop': () => {
      setTimer(null);
      ctx.render();
      root.querySelector('[data-form="log"] input[name="page"]')?.focus();
    },
  });
}
