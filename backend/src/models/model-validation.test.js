import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Category from './Category.js';
import Collection from './Collection.js';
import Comment from './Comment.js';
import Document from './Document.js';
import Download from './Download.js';
import Favorite from './Favorite.js';
import Notification from './Notification.js';
import Rating from './Rating.js';
import Report from './Report.js';
import Subject from './Subject.js';
import User from './User.js';

const userId = new mongoose.Types.ObjectId();

function validDocument(overrides = {}) {
  return {
    title: 'Tài liệu kiểm thử',
    originalName: 'test.pdf',
    storedName: 'test-file-id',
    mimeType: 'application/pdf',
    size: 1024,
    owner: userId,
    ...overrides
  };
}

test('models apply default values and validate minimal valid records', async () => {
  const user = new User({
    name: 'Nguyen Van A',
    email: 'user@example.test',
    passwordHash: 'password-hash'
  });
  const document = new Document(validDocument());
  const collection = new Collection({ owner: userId, name: 'Tài liệu của tôi' });
  const rating = new Rating({ document: document._id, user: userId, value: 5 });
  const comment = new Comment({ document: document._id, user: userId, text: 'Hay' });
  const favorite = new Favorite({ document: document._id, user: userId });
  const download = new Download({ document: document._id });
  const report = new Report({ document: document._id, reporter: userId, reason: 'spam' });
  const notification = new Notification({ recipient: userId, title: 'Thông báo', message: 'Nội dung' });

  await Promise.all([
    user.validate(),
    document.validate(),
    collection.validate(),
    rating.validate(),
    comment.validate(),
    favorite.validate(),
    download.validate(),
    report.validate(),
    notification.validate()
  ]);

  assert.equal(user.role, 'user');
  assert.equal(user.isActive, true);
  assert.equal(document.status, 'pending');
  assert.equal(document.version, 1);
  assert.deepEqual(collection.documents, []);
  assert.equal(favorite.isActive, true);
  assert.equal(download.user, null);
  assert.equal(report.status, 'pending');
  assert.equal(notification.type, 'system');
  assert.equal(notification.isRead, false);
});

test('user model trims names, normalizes emails, and rejects invalid roles', async () => {
  const user = new User({
    name: '  Nguyen Van A  ',
    email: '  USER@EXAMPLE.TEST  ',
    passwordHash: 'password-hash'
  });

  assert.equal(user.name, 'Nguyen Van A');
  assert.equal(user.email, 'user@example.test');
  user.role = 'moderator';

  await assert.rejects(() => user.validate(), { name: 'ValidationError' });
});

test('document model enforces required metadata, title length, status, and version', async (context) => {
  const cases = [
    { label: 'missing title', value: validDocument({ title: '' }) },
    { label: 'missing owner', value: validDocument({ owner: undefined }) },
    { label: 'title over 180 characters', value: validDocument({ title: 'x'.repeat(181) }) },
    { label: 'unsupported status', value: validDocument({ status: 'published' }) },
    { label: 'version below one', value: validDocument({ version: 0 }) }
  ];

  for (const { label, value } of cases) {
    await context.test(label, async () => {
      await assert.rejects(() => new Document(value).validate(), { name: 'ValidationError' });
    });
  }
});

test('rating model enforces the one-to-five range', async (context) => {
  for (const value of [0, 6]) {
    await context.test(`rejects rating ${value}`, async () => {
      await assert.rejects(
        () => new Rating({ document: userId, user: userId, value }).validate(),
        { name: 'ValidationError' }
      );
    });
  }
});

test('comment model requires text and rejects text beyond 2000 characters', async (context) => {
  for (const text of ['', 'x'.repeat(2001)]) {
    await context.test(`rejects comment length ${text.length}`, async () => {
      await assert.rejects(
        () => new Comment({ document: userId, user: userId, text }).validate(),
        { name: 'ValidationError' }
      );
    });
  }
});

test('collection model requires a name and enforces its maximum length', async (context) => {
  for (const name of ['', 'x'.repeat(101)]) {
    await context.test(`rejects collection name length ${name.length}`, async () => {
      await assert.rejects(
        () => new Collection({ owner: userId, name }).validate(),
        { name: 'ValidationError' }
      );
    });
  }
});

test('category and report models reject unsupported enum values', async () => {
  await assert.rejects(
    () => new Category({ name: 'Danh mục', type: 'unsupported' }).validate(),
    { name: 'ValidationError' }
  );
  await assert.rejects(
    () => new Report({ document: userId, reporter: userId, reason: 'invalid' }).validate(),
    { name: 'ValidationError' }
  );
});

test('notification and subject models enforce required fields', async () => {
  await assert.rejects(
    () => new Notification({ recipient: userId, title: ' ', message: 'Nội dung' }).validate(),
    { name: 'ValidationError' }
  );
  await assert.rejects(
    () => new Subject({ name: ' ' }).validate(),
    { name: 'ValidationError' }
  );
});

test('models declare unique indexes for records that must not duplicate', () => {
  const sameIndex = (keys, fields) =>
    Object.keys(keys).length === Object.keys(fields).length &&
    Object.entries(fields).every(([field, direction]) => keys[field] === direction);
  const hasUniqueIndex = (model, fields) => model.schema.indexes().some(([keys, options]) =>
    options.unique && sameIndex(keys, fields)
  );

  assert.ok(hasUniqueIndex(User, { email: 1 }));
  assert.ok(hasUniqueIndex(Collection, { owner: 1, name: 1 }));
  assert.ok(hasUniqueIndex(Rating, { document: 1, user: 1 }));
  assert.ok(hasUniqueIndex(Favorite, { document: 1, user: 1 }));
  assert.ok(hasUniqueIndex(Report, { document: 1, reporter: 1 }));
});
