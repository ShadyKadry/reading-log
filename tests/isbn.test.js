import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromOpenLibrary, lookupIsbn, normalizeIsbn } from '../js/isbn.js';

test('ISBN check digits', () => {
  assert.equal(normalizeIsbn('978-0-14-032872-1'), '9780140328721');
  assert.equal(normalizeIsbn('0-14-032872-6'), '0140328726');
  assert.equal(normalizeIsbn('080442957X'), '080442957X');
  assert.equal(normalizeIsbn('9780140328722'), null);
  assert.equal(normalizeIsbn('hello'), null);
});

test('reads Open Library data, and errors when unknown', async () => {
  const json = { 'ISBN:9780140328721': { title: 'Fantastic Mr. Fox', authors: [{ name: 'Roald Dahl' }], number_of_pages: 96 } };
  assert.deepEqual(fromOpenLibrary(json, '9780140328721'), { title: 'Fantastic Mr. Fox', author: 'Roald Dahl', pages: 96 });
  const fake = (body) => async () => ({ ok: true, json: async () => body });
  assert.equal((await lookupIsbn('9780140328721', fake(json))).pages, 96);
  await assert.rejects(lookupIsbn('9780140328721', fake({})), /doesn’t know/);
  await assert.rejects(lookupIsbn('123', fake(json)), /valid ISBN/);
});
