import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidUniversity, normalizeSearchText, searchUniversities } from './hcmUniversities.js';

test('university names only accept names from the HCMC source', () => {
  assert.equal(isValidUniversity('Trường Đại học Văn Lang'), true);
  assert.equal(isValidUniversity('Trường không tồn tại'), false);
  assert.equal(isValidUniversity(''), true);
});

test('university search supports Vietnamese accents and compact text', () => {
  assert.equal(normalizeSearchText('Lập trình Web').replace(/\s+/g, ''), 'laptrinhweb');
  assert.ok(searchUniversities('dai hoc van lang').includes('Trường Đại học Văn Lang'));
  assert.ok(searchUniversities('vanlang').includes('Trường Đại học Văn Lang'));
});
