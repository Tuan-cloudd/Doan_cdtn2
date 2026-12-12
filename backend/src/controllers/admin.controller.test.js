import test from 'node:test';
import assert from 'node:assert/strict';
import User from '../models/User.js';
import Document from '../models/Document.js';
import Download from '../models/Download.js';
import { dashboard } from './admin.controller.js';

function response() {
  return {
    body: null,
    json(body) { this.body = body; return this; }
  };
}

function query(rows) {
  return {
    populate() { return this; },
    sort() { return this; },
    limit() { return this; },
    then(resolve, reject) { return Promise.resolve(rows).then(resolve, reject); }
  };
}

function mockDashboardQueries(t) {
  const original = {
    userCount: User.countDocuments,
    userAggregate: User.aggregate,
    documentCount: Document.countDocuments,
    documentFind: Document.find,
    documentAggregate: Document.aggregate,
    downloadCount: Download.countDocuments,
    downloadAggregate: Download.aggregate
  };
  const pipelines = [];
  User.countDocuments = async () => 10;
  Document.countDocuments = async (filter) => filter.status === 'approved' ? 8 : 2;
  Download.countDocuments = async () => 30;
  Document.find = () => query([]);
  User.aggregate = async (pipeline) => {
    pipelines.push(pipeline);
    const group = pipeline.find((stage) => stage.$group)?.$group;
    if (group?._id === '$role') {
      return [{ _id: 'user', count: 9 }, { _id: 'admin', count: 1 }];
    }
    return [{ _id: '2026-03', count: 2 }];
  };
  Document.aggregate = async (pipeline) => {
    pipelines.push(pipeline);
    const group = pipeline.find((stage) => stage.$group)?.$group;
    if (group?._id === '$status') {
      return [{ _id: 'approved', count: 8 }, { _id: 'pending', count: 2 }];
    }
    if (group?._id === '$subject') {
      return [{ _id: 'Cơ sở dữ liệu', count: 5 }, { _id: 'Lập trình', count: 3 }];
    }
    if (group?.weightedRating) {
      return [{ _id: null, count: 4, weightedRating: 18 }];
    }
    return [{ _id: '2026-03', count: 3 }];
  };
  Download.aggregate = async (pipeline) => {
    pipelines.push(pipeline);
    return [{ _id: '2026-03', count: 12 }];
  };

  t.after(() => {
    User.countDocuments = original.userCount;
    User.aggregate = original.userAggregate;
    Document.countDocuments = original.documentCount;
    Document.find = original.documentFind;
    Document.aggregate = original.documentAggregate;
    Download.countDocuments = original.downloadCount;
    Download.aggregate = original.downloadAggregate;
  });

  return { pipelines };
}

test('admin dashboard returns summary metrics and chart-ready series', async (t) => {
  mockDashboardQueries(t);
  const res = response();

  await dashboard({ query: {} }, res);

  assert.equal(res.body.periodMonths, 12);
  assert.deepEqual(res.body.stats, {
    users: 10,
    documents: 8,
    pending: 2,
    downloads: 30,
    averageRating: 4.5,
    ratingCount: 4
  });
  assert.equal(res.body.charts.monthlyActivity.length, 12);
  assert.ok(res.body.charts.monthlyActivity.every((month) =>
    Number.isInteger(month.users) &&
    Number.isInteger(month.documents) &&
    Number.isInteger(month.downloads)
  ));
  assert.deepEqual(res.body.charts.documentStatuses, [
    { status: 'approved', count: 8 },
    { status: 'pending', count: 2 },
    { status: 'rejected', count: 0 },
    { status: 'archived', count: 0 }
  ]);
  assert.deepEqual(res.body.charts.userRoles, [
    { role: 'user', count: 9 },
    { role: 'admin', count: 1 }
  ]);
  assert.deepEqual(res.body.charts.topSubjects, [
    { subject: 'Cơ sở dữ liệu', count: 5 },
    { subject: 'Lập trình', count: 3 }
  ]);
});

test('admin dashboard accepts supported chart periods and falls back for unsupported values', async (t) => {
  mockDashboardQueries(t);
  const sixMonths = response();
  const unsupported = response();

  await dashboard({ query: { months: '6' } }, sixMonths);
  await dashboard({ query: { months: '3' } }, unsupported);

  assert.equal(sixMonths.body.periodMonths, 6);
  assert.equal(sixMonths.body.charts.monthlyActivity.length, 6);
  assert.equal(unsupported.body.periodMonths, 12);
  assert.equal(unsupported.body.charts.monthlyActivity.length, 12);
});

test('admin dashboard includes month-bound aggregation pipelines for all activity types', async (t) => {
  const { pipelines } = mockDashboardQueries(t);
  const res = response();

  await dashboard({ query: { months: '24' } }, res);

  const dates = pipelines
    .map((pipeline) => pipeline.find((stage) => stage.$group)?.$group?._id?.$dateToString)
    .filter(Boolean);
  assert.deepEqual(dates.map((date) => date.date).sort(), [
    '$createdAt',
    '$createdAt',
    '$downloadedAt'
  ]);
  assert.ok(dates.every((date) => date.timezone === '+07:00'));
  assert.equal(res.body.charts.monthlyActivity.length, 24);
});
