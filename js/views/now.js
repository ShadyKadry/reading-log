// Home: what you're reading, log a session, the week at a glance.

import { esc, onAction, onForm, toast } from '../ui.js';
import { uid } from '../store.js';
import { currentPage, makeSession, isComplete, stats, goalStatus } from '../reading.js';
import { fmtDate } from '../dates.js';
import { stat, columns, bookProgress, estimateLine } from '../components.js';

/** Logs "now on page X"; finishes the book when you reach the end. */
export function logPage(ctx, bookId, toPage) {
  const { state } = ctx;
  const book = state.books.find((b) => b.id === bookId);
  let session;
  try {
    session = makeSession(book, state.sessions, toPage, ctx.today(), uid());
  } catch (err) {
    toast(err.message);
    return;
  }
  ctx.update((s) => {
    s.sessions.push(session);
    if (isComplete(book, s.sessions)) {
      book.status = 'finished';
      book.finishedAt = ctx.today();
    }
  });
  if (book.status === 'finished') {
    const n = stats(state.books, state.sessions, ctx.today()).finishedThisYear;
    toast(`Finished ${book.title}! That's ${n} this year.`);
  } else {
    toast(`+${session.pages} pages. You're on page ${session.toPage}.`);
  }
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

  const goalPill = !goal ? '' : goal.diff >= -0.5
    ? '<span class="pill pill-ok">on track</span>'
    : `<span class="pill pill-warn">${Math.ceil(-goal.diff)} behind</span>`;

  root.innerHTML = `
    <h1>Reading</h1>
    <div class="stats">
      ${stat(st.streak, st.streak === 1 ? 'day in a row' : 'days in a row')}
      ${stat(st.week, `pages in 7 days · ${st.daysReadThisWeek}/7 days`)}
      <div class="stat"><div class="stat-value">${st.finishedThisYear}${state.settings.yearGoal ? `<span class="muted small"> / ${state.settings.yearGoal}</span>` : ''}</div>
        <div class="stat-label">books this year ${goalPill}</div></div>
    </div>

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

    <section class="card">
      <h2>Last 7 days</h2>
      ${columns(st.last7.map((d) => ({ label: fmtDate(d.iso, { weekday: 'narrow' }), title: fmtDate(d.iso), value: d.pages, current: d.iso === today })))}
      <p class="muted small">${st.month} pages this month · ${st.year} this year</p>
    </section>
  `;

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
  });
}
