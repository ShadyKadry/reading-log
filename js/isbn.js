// Add a book by ISBN: Open Library's free API (no key). Pure helpers + one fetch.

/** Digits (and a final X) of a valid ISBN-10 or ISBN-13, else null. */
export function normalizeIsbn(input) {
  const s = String(input || '').toUpperCase().replace(/[^0-9X]/g, '');
  if (/^\d{9}[\dX]$/.test(s)) {
    const sum = [...s].reduce((n, c, i) => n + (c === 'X' ? 10 : Number(c)) * (10 - i), 0);
    return sum % 11 === 0 ? s : null;
  }
  if (/^\d{13}$/.test(s)) {
    const sum = [...s].reduce((n, c, i) => n + Number(c) * (i % 2 ? 3 : 1), 0);
    return sum % 10 === 0 ? s : null;
  }
  return null;
}

/** Open Library's answer -> { title, author, pages } or null if it doesn't know the book. */
export function fromOpenLibrary(json, isbn) {
  const b = json?.[`ISBN:${isbn}`];
  if (!b?.title) return null;
  return {
    title: b.subtitle ? `${b.title}: ${b.subtitle}` : b.title,
    author: (b.authors || []).map((a) => a.name).filter(Boolean).join(', '),
    pages: Number.isFinite(b.number_of_pages) ? b.number_of_pages : null,
  };
}

export async function lookupIsbn(input, fetchImpl = fetch) {
  const isbn = normalizeIsbn(input);
  if (!isbn) throw new Error('That isn’t a valid ISBN (10 or 13 digits, usually on the back cover).');
  const res = await fetchImpl(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`);
  if (!res.ok) throw new Error(`Open Library didn’t answer (${res.status}). Fill it in by hand.`);
  const book = fromOpenLibrary(await res.json(), isbn);
  if (!book) throw new Error('Open Library doesn’t know this ISBN. Fill it in by hand.');
  return book;
}
