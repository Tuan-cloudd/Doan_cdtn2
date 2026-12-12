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

test('pagination shows compact neighbors near the beginning without a leading ellipsis', () => {
  assert.deepEqual(getVisiblePages(1, 50), [1, 2, 3, 4, 'end-ellipsis', 50]);
  assert.deepEqual(getVisiblePages(4, 50), [1, 2, 3, 4, 'end-ellipsis', 50]);
});

test('pagination shows compact neighbors near the end without a trailing ellipsis', () => {
  assert.deepEqual(getVisiblePages(47, 50), [1, 'start-ellipsis', 47, 48, 49, 50]);
  assert.deepEqual(getVisiblePages(50, 50), [1, 'start-ellipsis', 47, 48, 49, 50]);
});

test('pagination clamps current page to the existing range', () => {
  assert.deepEqual(getVisiblePages(0, 30), [1, 2, 3, 4, 'end-ellipsis', 30]);
  assert.deepEqual(getVisiblePages(100, 30), [1, 'start-ellipsis', 27, 28, 29, 30]);
});

test('pagination treats empty or negative page totals as a single page', () => {
  assert.deepEqual(getVisiblePages(1, 0), [1]);
  assert.deepEqual(getVisiblePages(1, -3), [1]);
});
