import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { once } from 'node:events';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../app.js';
import Collection from '../models/Collection.js';
import Comment from '../models/Comment.js';
import Document from '../models/Document.js';
import Download from '../models/Download.js';
import Favorite from '../models/Favorite.js';
import Notification from '../models/Notification.js';
import Rating from '../models/Rating.js';
import Report from '../models/Report.js';
import User from '../models/User.js';
import { createToken } from '../utils/token.js';

const previousMongoUri = process.env.MONGODB_URI;
const previousJwtSecret = process.env.JWT_SECRET;
const requestCount = 100;
const concurrentWorkers = 20;

let mongo;
let server;
let baseUrl;
let owner;
let contributor;
let blockedUser;
let administrator;
let ownerToken;
let contributorToken;
let blockedToken;
let adminToken;
let searchableDocuments;
let pendingDocument;

function documentFields(overrides = {}) {
  return {
    title: 'Tài liệu tích hợp',
    description: 'Tài liệu phục vụ kiểm thử MongoDB',
    originalName: 'integration.pdf',
    storedName: `integration-${new mongoose.Types.ObjectId()}`,
    mimeType: 'application/pdf',
    size: 1024,
    owner: owner._id,
    ownerName: owner.name,
    searchText: 'tai lieu nguyen quoc thanh',
    university: 'Đại học kiểm thử',
    faculty: 'Kỹ thuật',
    major: 'Khoa học máy tính',
    subject: 'Cơ sở dữ liệu',
    documentType: 'Giáo trình',
    keywords: ['integration'],
    status: 'approved',
    downloads: 0,
    ...overrides
  };
}

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${baseUrl}/api${path}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  return {
    status: response.status,
    body: await response.json()
  };
}

before(async () => {
  process.env.JWT_SECRET = 'studyshare-integration-test-secret';
  mongo = await MongoMemoryServer.create({ instance: { dbName: 'studyshare-integration' } });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(process.env.MONGODB_URI);

  const indexedModels = [Collection, Comment, Document, Download, Favorite, Notification, Rating, Report, User];
  await Promise.all(indexedModels.map((model) => model.init()));

  owner = await User.create({
    name: 'Nguyễn Quốc Thành',
    email: 'owner.integration@example.test',
    passwordHash: 'seed-hash'
  });
  contributor = await User.create({
    name: 'Trần Văn A',
    email: 'contributor.integration@example.test',
    passwordHash: 'seed-hash'
  });
  blockedUser = await User.create({
    name: 'Tài khoản bị khóa',
    email: 'blocked.integration@example.test',
    passwordHash: 'seed-hash',
    isActive: false
  });
  administrator = await User.create({
    name: 'Quản trị viên',
    email: 'admin.integration@example.test',
    passwordHash: 'seed-hash',
    role: 'admin'
  });
  ownerToken = createToken(owner._id.toString());
  contributorToken = createToken(contributor._id.toString());
  blockedToken = createToken(blockedUser._id.toString());
  adminToken = createToken(administrator._id.toString());

  const first = await Document.create(documentFields({
    title: 'Cơ sở dữ liệu căn bản',
    originalName: 'co-so-du-lieu.pdf',
    searchText: 'co so du lieu can ban nguyen quoc thanh',
    downloads: 100
  }));
  const second = await Document.create(documentFields({
    title: 'Bài tập Cơ sở dữ liệu',
    originalName: 'bai-tap.pdf',
    searchText: 'bai tap co so du lieu nguyen quoc thanh',
    downloads: 50
  }));
  pendingDocument = await Document.create(documentFields({
    title: 'Tài liệu chờ duyệt',
    originalName: 'cho-duyet.pdf',
    storedName: `pending-${new mongoose.Types.ObjectId()}`,
    subject: 'Cơ sở dữ liệu',
    status: 'pending',
    downloads: 10000
  }));
  searchableDocuments = [first, second];

  await Document.insertMany(Array.from({ length: 500 }, (_, index) =>
    documentFields({
      title: `Bài giảng kiểm thử ${index}`,
      originalName: `lecture-${index}.pdf`,
      storedName: `lecture-${index}`,
      searchText: `bai giang kiem thu ${index} nguyen quoc thanh`,
      subject: 'Lập trình',
      downloads: index % 10
    })
  ));

  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  if (mongo) await mongo.stop();
  if (previousMongoUri === undefined) delete process.env.MONGODB_URI;
  else process.env.MONGODB_URI = previousMongoUri;
  if (previousJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = previousJwtSecret;
});

test('real API authentication rejects missing or invalid JWTs and loads the current user', async () => {
  const missing = await request('/features/collections');
  const invalid = await request('/features/collections', { token: 'not-a-valid-token' });
  const profile = await request('/auth/me', { token: ownerToken });
  const blocked = await request('/auth/me', { token: blockedToken });
  const forbidden = await request('/admin/dashboard', { token: ownerToken });

  assert.equal(missing.status, 401);
  assert.equal(invalid.status, 401);
  assert.equal(blocked.status, 401);
  assert.equal(profile.status, 200);
  assert.equal(profile.body.user.email, owner.email);
  assert.equal(profile.body.user.passwordHash, undefined);
  assert.equal(forbidden.status, 403);
});

test('MongoDB-backed search matches uploader names with Vietnamese accents and compact text', async () => {
  const accentSearch = await request('/documents?q=NGUYEN&limit=10');
  const compactSearch = await request('/documents?q=coso');

  assert.equal(accentSearch.status, 200);
  assert.equal(accentSearch.body.pagination.total, 502);
  assert.ok(accentSearch.body.documents.every((document) => document.status === 'approved'));
  assert.ok(accentSearch.body.documents.some((document) =>
    document.owner.name === 'Nguyễn Quốc Thành'
  ));
  assert.ok(!accentSearch.body.documents.some((document) => document._id === pendingDocument._id.toString()));
  assert.deepEqual(
    compactSearch.body.documents.map((document) => document._id).sort(),
    searchableDocuments.map((document) => document._id.toString()).sort()
  );
});

test('MongoDB-backed filters, popularity sorting, and pagination return the expected page', async () => {
  const result = await request(
    '/documents?subject=C%C6%A1%20s%E1%BB%9F%20d%E1%BB%AF%20li%E1%BB%87u&fileFormat=pdf&sort=popular&page=1&limit=1'
  );

  assert.equal(result.status, 200);
  assert.deepEqual(result.body.pagination, { page: 1, limit: 1, total: 2, pages: 2 });
  assert.equal(result.body.documents.length, 1);
  assert.equal(result.body.documents[0]._id, searchableDocuments[0]._id.toString());
  assert.equal(result.body.documents[0].downloads, 100);
});

test('admin dashboard returns real MongoDB counts and Vietnamese-localized monthly chart series', async () => {
  const result = await request('/admin/dashboard?months=6', { token: adminToken });

  assert.equal(result.status, 200);
  assert.equal(result.body.periodMonths, 6);
  assert.deepEqual(result.body.stats, {
    users: 4,
    documents: 502,
    pending: 1,
    downloads: 0,
    averageRating: 0,
    ratingCount: 0
  });
  assert.equal(result.body.charts.monthlyActivity.length, 6);
  assert.equal(result.body.charts.monthlyActivity[5].users, 4);
  assert.equal(result.body.charts.monthlyActivity[5].documents, 503);
  assert.deepEqual(result.body.charts.documentStatuses, [
    { status: 'approved', count: 502 },
    { status: 'pending', count: 1 },
    { status: 'rejected', count: 0 },
    { status: 'archived', count: 0 }
  ]);
  assert.deepEqual(result.body.charts.topSubjects[0], {
    subject: 'Lập trình',
    count: 500
  });
});

test('public document details are available while pending documents remain hidden', async () => {
  const available = await request(`/documents/${searchableDocuments[0]._id}`);
  const pending = await request(`/documents/${pendingDocument._id}`);

  assert.equal(available.status, 200);
  assert.equal(available.body.document.owner.name, owner.name);
  assert.deepEqual(available.body.comments, []);
  assert.equal(pending.status, 404);
});

test('rating upserts the signed-in user rating and updates aggregate values in MongoDB', async () => {
  const invalidRating = await request(`/documents/${searchableDocuments[0]._id}/rating`, {
    method: 'PUT',
    token: ownerToken,
    body: { value: 3.5 }
  });
  const firstRating = await request(`/documents/${searchableDocuments[0]._id}/rating`, {
    method: 'PUT',
    token: ownerToken,
    body: { value: 5 }
  });
  const updatedRating = await request(`/documents/${searchableDocuments[0]._id}/rating`, {
    method: 'PUT',
    token: ownerToken,
    body: { value: 3 }
  });
  const storedRatings = await Rating.find({ document: searchableDocuments[0]._id });

  assert.equal(invalidRating.status, 400);
  assert.deepEqual(firstRating.body, { averageRating: 5, ratingCount: 1 });
  assert.deepEqual(updatedRating.body, { averageRating: 3, ratingCount: 1 });
  assert.equal(storedRatings.length, 1);
  assert.equal(storedRatings[0].value, 3);
});

test('comments persist and notify the document owner in the real database', async () => {
  const invalidComment = await request(`/documents/${searchableDocuments[0]._id}/comments`, {
    method: 'POST',
    token: contributorToken,
    body: { text: 'x'.repeat(2001) }
  });
  const comment = await request(`/documents/${searchableDocuments[0]._id}/comments`, {
    method: 'POST',
    token: contributorToken,
    body: { text: '  Bình luận kiểm thử tích hợp  ' }
  });
  const notifications = await request('/features/notifications', { token: ownerToken });

  assert.equal(invalidComment.status, 400);
  assert.equal(comment.status, 201);
  assert.equal(comment.body.comment.text, 'Bình luận kiểm thử tích hợp');
  assert.equal(notifications.status, 200);
  assert.equal(notifications.body.unreadCount, 1);
  assert.equal(notifications.body.notifications[0].recipient, owner._id.toString());
  assert.equal(await Comment.countDocuments({ document: searchableDocuments[0]._id }), 1);
  assert.equal(await Notification.countDocuments({ recipient: owner._id }), 1);
});

test('favorite endpoint toggles the persisted favorite state', async () => {
  const added = await request(`/documents/${searchableDocuments[0]._id}/favorite`, {
    method: 'POST',
    token: ownerToken
  });
  const removed = await request(`/documents/${searchableDocuments[0]._id}/favorite`, {
    method: 'POST',
    token: ownerToken
  });
  const favorite = await Favorite.findOne({
    document: searchableDocuments[0]._id,
    user: owner._id
  });

  assert.deepEqual(added.body, { isFavorite: true });
  assert.deepEqual(removed.body, { isFavorite: false });
  assert.equal(favorite.isActive, false);
});

test('collection routes persist, populate, and remove document references', async () => {
  const created = await request('/features/collections', {
    method: 'POST',
    token: ownerToken,
    body: { name: '  Bộ sưu tập tích hợp  ', description: '  Tạo qua API  ' }
  });
  const collectionId = created.body.collection._id;
  const added = await request(`/features/collections/${collectionId}/documents/${searchableDocuments[0]._id}`, {
    method: 'PUT',
    token: ownerToken
  });
  const duplicate = await request('/features/collections', {
    method: 'POST',
    token: ownerToken,
    body: { name: 'Bộ sưu tập tích hợp' }
  });
  const listed = await request('/features/collections', { token: ownerToken });
  const hiddenFromOtherUser = await request(`/features/collections/${collectionId}`, {
    token: contributorToken
  });
  const removed = await request(`/features/collections/${collectionId}/documents/${searchableDocuments[0]._id}`, {
    method: 'DELETE',
    token: ownerToken
  });
  const collection = await Collection.findById(collectionId);

  assert.equal(created.status, 201);
  assert.equal(created.body.collection.name, 'Bộ sưu tập tích hợp');
  assert.equal(duplicate.status, 409);
  assert.equal(hiddenFromOtherUser.status, 404);
  assert.deepEqual(added.body, { isInCollection: true });
  assert.equal(listed.body.collections[0].documents[0]._id, searchableDocuments[0]._id.toString());
  assert.deepEqual(removed.body, { isInCollection: false });
  assert.equal(collection.documents.length, 0);
});

test('download history reads persisted records and populates the document owner', async () => {
  await Download.create({ document: searchableDocuments[0]._id, user: owner._id });
  const history = await request('/features/history/downloads', { token: ownerToken });

  assert.equal(history.status, 200);
  assert.equal(history.body.documents[0]._id, searchableDocuments[0]._id.toString());
  assert.equal(history.body.documents[0].owner.name, owner.name);
});

test('reports are stored once and duplicate submissions return a conflict', async () => {
  const path = `/features/documents/${searchableDocuments[0]._id}/reports`;
  const first = await request(path, {
    method: 'POST',
    token: contributorToken,
    body: { reason: 'wrong_subject', details: '  Môn học chưa chính xác  ' }
  });
  const duplicate = await request(path, {
    method: 'POST',
    token: contributorToken,
    body: { reason: 'wrong_subject', details: 'Báo cáo lặp lại' }
  });

  assert.equal(first.status, 201);
  assert.equal(duplicate.status, 409);
  assert.equal(await Report.countDocuments({
    document: searchableDocuments[0]._id,
    reporter: contributor._id
  }), 1);
});

test('registration, login, and authenticated profile use real password hashing and MongoDB', async () => {
  const registered = await request('/auth/register', {
    method: 'POST',
    body: {
      name: '  Người dùng tích hợp  ',
      email: 'NEW.USER@EXAMPLE.TEST',
      password: 'integration-password'
    }
  });

  assert.equal(registered.status, 201);
  assert.equal(registered.body.user.email, 'new.user@example.test');
  assert.equal(registered.body.user.name, 'Người dùng tích hợp');
  assert.equal(registered.body.user.passwordHash, undefined);
  assert.ok(registered.body.token);

  const duplicate = await request('/auth/register', {
    method: 'POST',
    body: {
      name: 'Người dùng trùng',
      email: 'new.user@example.test',
      password: 'integration-password'
    }
  });
  assert.equal(duplicate.status, 409);

  const login = await request('/auth/login', {
    method: 'POST',
    body: { email: 'NEW.USER@EXAMPLE.TEST', password: 'integration-password' }
  });
  const profile = await request('/auth/me', { token: login.body.token });

  assert.equal(login.status, 200);
  assert.equal(profile.status, 200);
  assert.equal(profile.body.user.email, 'new.user@example.test');
});

test('real MongoDB search API serves 100 concurrent requests without failures', async (context) => {
  const latencies = [];
  const errors = [];
  const started = performance.now();

  await Promise.all(Array.from({ length: concurrentWorkers }, async () => {
    for (let index = 0; index < requestCount / concurrentWorkers; index += 1) {
      const requestStarted = performance.now();
      try {
        const result = await request('/documents?q=Nguyen&limit=10');
        latencies.push(performance.now() - requestStarted);
        if (result.status !== 200) errors.push(result.status);
      } catch (error) {
        errors.push(error.message);
      }
    }
  }));

  const sortedLatencies = [...latencies].sort((left, right) => left - right);
  const elapsed = performance.now() - started;
  const p50 = sortedLatencies[Math.floor(sortedLatencies.length * 0.5)];
  const p95 = sortedLatencies[Math.ceil(sortedLatencies.length * 0.95) - 1];
  const max = sortedLatencies[sortedLatencies.length - 1];

  assert.equal(errors.length, 0, `Unexpected search API failures: ${errors.join(', ')}`);
  assert.equal(latencies.length, requestCount);
  context.diagnostic(
    `MongoDB integration benchmark: ${latencies.length}/${requestCount} passed, ` +
    `${concurrentWorkers} concurrent workers, 502 matching documents, ` +
    `total ${elapsed.toFixed(1)} ms, p50 ${p50.toFixed(2)} ms, ` +
    `p95 ${p95.toFixed(2)} ms, max ${max.toFixed(2)} ms. ` +
    'Local ephemeral MongoDB; synthetic seed data, not production capacity.'
  );
});
