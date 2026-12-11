import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePageSize } from './pagination.js';

test('page size supports the requested choices and caps larger values at 1000', () => {
  assert.equal(parsePageSize('10'), 10);
  assert.equal(parsePageSize('100'), 100);
  assert.equal(parsePageSize('1000'), 1000);
  assert.equal(parsePageSize('2000'), 1000);
});

test('invalid or zero page sizes use the default', () => {
  assert.equal(parsePageSize('invalid'), 10);
  assert.equal(parsePageSize('0'), 10);
});
