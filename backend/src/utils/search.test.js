import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAccentInsensitivePattern,
  buildDocumentSearchClauses,
  splitSearchTerms
} from './search.js';

test('search terms ignore case, Vietnamese accents, punctuation, and repeated whitespace', () => {
  assert.deepEqual(splitSearchTerms('  NGUYỄN,   Quốc Thành  '), ['nguyen', 'quoc', 'thanh']);
});

test('search patterns match accented names whether the query is joined or separated', () => {
  const spacedName = new RegExp(`^${buildAccentInsensitivePattern('nguyen quoc thanh')}$`, 'i');
  const joinedName = new RegExp(`^${buildAccentInsensitivePattern('NGUYENQUOCTHANH')}$`, 'i');

  assert.equal(spacedName.test('Nguyễn Quốc Thành'), true);
  assert.equal(joinedName.test('Nguyễn Quốc Thành'), true);
  assert.equal(new RegExp(buildAccentInsensitivePattern('nguyen'), 'i').test('NGUYỄN'), true);
});

test('search patterns treat regex punctuation as literal characters', () => {
  const pattern = new RegExp(buildAccentInsensitivePattern('C++'), 'i');

  assert.equal(pattern.test('C++'), true);
  assert.equal(pattern.test('C'), false);
});

test('document search clauses include linked uploader matches for older documents', () => {
  const ownerId = 'user-id';
  const [clause] = buildDocumentSearchClauses(['nguyen'], new Map([['nguyen', [ownerId]]]));

  assert.ok(clause.$or.some((match) => match.owner?.$in?.includes(ownerId)));
  assert.ok(clause.$or.some((match) => match.title?.$regex));
});
