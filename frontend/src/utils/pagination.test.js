import test from 'node:test';
import assert from 'node:assert/strict';
import { getVisiblePages } from './pagination.js';

test('all pages are visible when the page count fits the compact navigation row', () => {
  assert.deepEqual(getVisiblePages(1, 22), Array.from({ length: 22 }, (_, index) => index + 1));
});

test('page list shows nearby pages and ellipses when navigating in the middle', () => {
  assert.deepEqual(getVisiblePages(6, 50), [1, 'start-ellipsis', 5, 6, 7, 'end-ellipsis', 50]);
});

test('page list shows the last pages and the final page without an extra ellipsis', () => {
  assert.deepEqual(getVisiblePages(50, 50), [1, 'start-ellipsis', 47, 48, 49, 50]);
});

test('one and two page result sets only show the pages that exist', () => {
  assert.deepEqual(getVisiblePages(1, 1), [1]);
  assert.deepEqual(getVisiblePages(1, 2), [1, 2]);
});
