// Books: add, filter by status, edit, delete.

import { esc, onAction, onForm } from '../ui.js';
import { uid } from '../store.js';
import { STATUSES } from '../reading.js';
import { bookProgress, stars } from '../components.js';
import { fmtDate } from '../dates.js';
import { lookupIsbn } from '../isbn.js';

let filter = 'reading'; // survives re-renders

/** Status change with the dates that go with it. */
export function setStatus(book, status, today) {
  book.status = status;
  if (status === 'reading') book.startedAt ||= today;
  if (status === 'finished') book.finishedAt ||= today;
  if (status !== 'finished') delete book.finishedAt;
}

const statusSelect = (book) => `
  <select data-status="${book.id}" aria-label="Status of ${esc(book.title)}">
    ${Object.entries(STATUSES).map(([k, label]) => `<option value="${k}"${book.status === k ? ' selected' : ''}>${label}</option>`).join('')}
  </select>`;

function editForm(book) {
  return `
    <details><summary>Edit</summary>
      <form class="form" data-form="edit" data-id="${book.id}">
        <div class="form-row">
          <label>Title<input name="title" value="${esc(book.title)}" required></label>
          <label>Author<input name="author" value="${esc(book.author)}"></label>
        </div>
        <div class="form-row">
          <label>Pages<input type="number" name="pages" min="1" value="${book.pages ?? ''}"></label>
          <label>Rating<select name="rating">
            <option value="">–</option>
            ${[1, 2, 3, 4, 5].map((n) => `<option value="${n}"${Number(book.rating) === n ? ' selected' : ''}>${n} ★</option>`).join('')}
          </select></label>
          <label>Finished on<input type="date" name="finishedAt" value="${book.finishedAt ?? ''}"></label>
        </div>
        <label>Notes<textarea name="notes" rows="3">${esc(book.notes)}</textarea></label>
        <div class="buttons">
          <button class="btn btn-primary">Save</button>
          <button type="button" class="btn btn-danger" data-action="delete" data-id="${book.id}">Delete book</button>
        </div>
      </form>
    </details>`;
}

export function render(root, ctx) {
  const { state } = ctx;
  const counts = Object.fromEntries(Object.keys(STATUSES).map((k) => [k, state.books.filter((b) => b.status === k).length]));
  const shown = state.books
    .filter((b) => filter === 'all' || b.status === filter)
    .sort((a, b) => (b.finishedAt || b.startedAt || b.addedAt || '').localeCompare(a.finishedAt || a.startedAt || a.addedAt || ''));

  root.innerHTML = `
    <h1>Books</h1>
    <section class="card">
      <h2>Add a book</h2>
      <form class="form" data-form="add">
        <div class="inline-form isbn-row">
          <label>ISBN (optional)<input name="isbn" inputmode="numeric" autocomplete="off" placeholder="978…"></label>
          <button type="button" class="btn" data-action="isbn">Look up</button>
          <span class="muted small" data-isbn-status></span>
        </div>
        <div class="form-row">
          <label>Title<input name="title" required autocomplete="off"></label>
          <label>Author<input name="author" autocomplete="off"></label>
        </div>
        <div class="form-row">
          <label>Pages<input type="number" name="pages" min="1" inputmode="numeric"></label>
          <label>Status<select name="status">
            <option value="reading">Reading now</option><option value="want">Want to read</option><option value="finished">Already finished</option>
          </select></label>
        </div>
        <div class="buttons"><button class="btn btn-primary">Add book</button></div>
      </form>
    </section>

    <div class="buttons" role="group" aria-label="Show">
      ${[...Object.entries(STATUSES), ['all', 'All']].map(([k, label]) => `
        <button class="btn btn-small${filter === k ? ' btn-primary' : ''}" data-action="filter" data-f="${k}" aria-pressed="${filter === k}">
          ${label} ${k === 'all' ? state.books.length : counts[k]}</button>`).join('')}
    </div>

    <section class="card" style="margin-top:1rem">
      ${shown.length ? `<ul class="list">${shown.map((b) => `
        <li>
          <div class="row">
            <div><h3>${esc(b.title)}</h3><p class="muted small">${esc(b.author || '')}${b.finishedAt ? ` · finished ${fmtDate(b.finishedAt, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''} ${stars(b.rating)}</p></div>
            ${statusSelect(b)}
          </div>
          ${b.status === 'reading' ? bookProgress(b, state.sessions) : ''}
          ${b.notes ? `<p class="small">${esc(b.notes)}</p>` : ''}
          ${editForm(b)}
        </li>`).join('')}</ul>` : `<p class="empty">No books here yet.</p>`}
    </section>
  `;

  const today = ctx.today();
  onForm(root, {
    add: (v, form) => {
      const book = { id: uid(), title: v.title, author: v.author, pages: v.pages || null, addedAt: today };
      setStatus(book, v.status, today);
      filter = v.status;
      ctx.update((s) => { s.books.push(book); }, `Added ${book.title}`);
      form.reset();
    },
    edit: (v, form) => ctx.update((s) => {
      const book = s.books.find((b) => b.id === form.dataset.id);
      Object.assign(book, {
        title: v.title, author: v.author, pages: v.pages || null,
        rating: v.rating ? Number(v.rating) : null, notes: v.notes,
      });
      if (v.finishedAt) { book.finishedAt = v.finishedAt; book.status = 'finished'; }
    }, 'Saved'),
  });
  onAction(root, {
    async isbn(el) {
      const form = el.closest('form');
      const status = form.querySelector('[data-isbn-status]');
      status.textContent = 'Looking it up…';
      try {
        const book = await lookupIsbn(form.elements.isbn.value);
        form.elements.title.value = book.title;
        form.elements.author.value = book.author;
        if (book.pages) form.elements.pages.value = book.pages;
        status.textContent = `Found: ${book.title}${book.pages ? `, ${book.pages} pages` : ''}. Check it, then Add book.`;
      } catch (err) {
        status.textContent = err.message;
      }
    },
    filter: (el) => { filter = el.dataset.f; ctx.update(() => {}); },
    delete: (el) => {
      const book = state.books.find((b) => b.id === el.dataset.id);
      if (!confirm(`Delete "${book.title}" and its reading sessions?`)) return;
      ctx.update((s) => {
        s.books = s.books.filter((b) => b.id !== book.id);
        s.sessions = s.sessions.filter((x) => x.bookId !== book.id);
      }, 'Deleted');
    },
  });
  root.addEventListener('change', (event) => {
    const id = event.target.dataset.status;
    if (!id) return;
    ctx.update((s) => setStatus(s.books.find((b) => b.id === id), event.target.value, today), 'Status changed');
  });
}
