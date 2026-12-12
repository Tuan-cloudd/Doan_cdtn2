import test from 'node:test';
import assert from 'node:assert/strict';
import Collection from '../models/Collection.js';
import Document from '../models/Document.js';
import Notification from '../models/Notification.js';
import Report from '../models/Report.js';
import {
  addDocumentToCollection,
  createCollection,
  createReport,
  getCollection,
  listNotifications,
  removeDocumentFromCollection
} from './feature.controller.js';

const collectionId = '507f1f77bcf86cd799439011';
const documentId = '507f1f77bcf86cd799439012';
const collectionOwnerId = '507f1f77bcf86cd799439013';
const documentOwnerId = '507f1f77bcf86cd799439014';

function queryResult(value) {
  return {
    select() { return this; },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); }
  };
}

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('adding a public document from another owner uses idempotent collection references', async (t) => {
  const originalCollectionFindOne = Collection.findOne;
  const originalDocumentFindOne = Document.findOne;
  const originalUpdateOne = Collection.updateOne;
  t.after(() => {
    Collection.findOne = originalCollectionFindOne;
    Document.findOne = originalDocumentFindOne;
    Collection.updateOne = originalUpdateOne;
  });

  let documentFilter;
  let collectionFilter;
  let updateFilter;
  let update;
  Collection.findOne = (filter) => {
    collectionFilter = filter;
    return queryResult({ _id: collectionId });
  };
  Document.findOne = (filter) => {
    documentFilter = filter;
    return queryResult({ _id: documentId, owner: documentOwnerId });
  };
  Collection.updateOne = async (filter, updateDocument) => {
    updateFilter = filter;
    update = updateDocument;
    return { matchedCount: 1 };
  };

  const res = response();
  await addDocumentToCollection({
    params: { id: collectionId, documentId },
    user: { _id: collectionOwnerId }
  }, res);

  assert.deepEqual(collectionFilter, { _id: collectionId, owner: collectionOwnerId });
  assert.deepEqual(documentFilter, { _id: documentId, status: 'approved' });
  assert.deepEqual(updateFilter, { _id: collectionId, owner: collectionOwnerId });
  assert.deepEqual(update, { $addToSet: { documents: documentId } });
  assert.deepEqual(res.body, { isInCollection: true });
});

test('adding a document is denied when the current user does not own the collection', async (t) => {
  const originalCollectionFindOne = Collection.findOne;
  const originalDocumentFindOne = Document.findOne;
  t.after(() => {
    Collection.findOne = originalCollectionFindOne;
    Document.findOne = originalDocumentFindOne;
  });

  let documentLookupCalled = false;
  Collection.findOne = () => queryResult(null);
  Document.findOne = () => {
    documentLookupCalled = true;
    return queryResult({ _id: documentId });
  };

  const res = response();
  await addDocumentToCollection({
    params: { id: collectionId, documentId },
    user: { _id: collectionOwnerId }
  }, res);

  assert.equal(res.statusCode, 404);
  assert.equal(documentLookupCalled, false);
});

test('collection detail is owner-scoped and filters unavailable or duplicate documents', async (t) => {
  const originalFindOne = Collection.findOne;
  t.after(() => { Collection.findOne = originalFindOne; });

  const availableDocument = { _id: documentId, owner: documentOwnerId };
  let lookupFilter;
  Collection.findOne = (filter) => {
    lookupFilter = filter;
    return {
      populate() { return this; },
      lean: async () => ({
        _id: collectionId,
        documents: [availableDocument, null, availableDocument]
      })
    };
  };

  const res = response();
  await getCollection({
    params: { id: collectionId },
    user: { _id: collectionOwnerId }
  }, res);

  assert.deepEqual(lookupFilter, { _id: collectionId, owner: collectionOwnerId });
  assert.deepEqual(res.body.collection.documents, [availableDocument]);
});

test('removing a document only pulls its reference from the owned collection', async (t) => {
  const originalUpdateOne = Collection.updateOne;
  t.after(() => { Collection.updateOne = originalUpdateOne; });

  let updateFilter;
  let update;
  Collection.updateOne = async (filter, updateDocument) => {
    updateFilter = filter;
    update = updateDocument;
    return { matchedCount: 1 };
  };

  const res = response();
  await removeDocumentFromCollection({
    params: { id: collectionId, documentId },
    user: { _id: collectionOwnerId }
  }, res);

  assert.deepEqual(updateFilter, { _id: collectionId, owner: collectionOwnerId });
  assert.deepEqual(update, { $pull: { documents: documentId } });
  assert.deepEqual(res.body, { isInCollection: false });
});

test('invalid collection and document ids are rejected before database access', async () => {
  const res = response();
  await addDocumentToCollection({
    params: { id: 'invalid', documentId },
    user: { _id: collectionOwnerId }
  }, res);

  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /không hợp lệ/i);
});

test('reports require an existing document and an allowed reason', async (t) => {
  const originalFindById = Document.findById;
  const originalCreate = Report.create;
  t.after(() => {
    Document.findById = originalFindById;
    Report.create = originalCreate;
  });

  let reportCreated = false;
  Document.findById = async () => ({ _id: documentId });
  Report.create = async () => { reportCreated = true; };
  const res = response();

  await createReport({
    params: { id: documentId },
    body: { reason: 'not-a-reason' },
    user: { _id: collectionOwnerId }
  }, res);

  assert.equal(res.statusCode, 400);
  assert.equal(reportCreated, false);
});

test('reporting a missing document returns 404 before validating the reason', async (t) => {
  const originalFindById = Document.findById;
  Document.findById = async () => null;
  t.after(() => { Document.findById = originalFindById; });
  const res = response();

  await createReport({
    params: { id: documentId },
    body: { reason: 'spam' },
    user: { _id: collectionOwnerId }
  }, res);

  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.body, { message: 'Không tìm thấy tài liệu' });
});

test('duplicate reports return 409 and do not expose a server error', async (t) => {
  const originalFindById = Document.findById;
  const originalCreate = Report.create;
  Document.findById = async () => ({ _id: documentId });
  Report.create = async () => { throw Object.assign(new Error('duplicate'), { code: 11000 }); };
  t.after(() => {
    Document.findById = originalFindById;
    Report.create = originalCreate;
  });
  const res = response();

  await createReport({
    params: { id: documentId },
    body: { reason: 'spam' },
    user: { _id: collectionOwnerId }
  }, res);

  assert.equal(res.statusCode, 409);
  assert.deepEqual(res.body, { message: 'Bạn đã báo cáo tài liệu này trước đó' });
});

test('successful reports trim and cap user-provided details', async (t) => {
  const originalFindById = Document.findById;
  const originalCreate = Report.create;
  const document = { _id: documentId };
  let createdReport;
  Document.findById = async () => document;
  Report.create = async (value) => { createdReport = value; };
  t.after(() => {
    Document.findById = originalFindById;
    Report.create = originalCreate;
  });
  const res = response();

  await createReport({
    params: { id: documentId },
    body: { reason: 'other', details: `  ${'x'.repeat(1001)}  ` },
    user: { _id: collectionOwnerId }
  }, res);

  assert.deepEqual(createdReport, {
    document: documentId,
    reporter: collectionOwnerId,
    reason: 'other',
    details: 'x'.repeat(1000)
  });
  assert.equal(res.statusCode, 201);
});

test('collection names are required before attempting a database write', async (t) => {
  const originalCreate = Collection.create;
  let createCalled = false;
  Collection.create = async () => { createCalled = true; };
  t.after(() => { Collection.create = originalCreate; });
  const res = response();

  await createCollection({ body: { name: '   ' }, user: { _id: collectionOwnerId } }, res);

  assert.equal(res.statusCode, 400);
  assert.equal(createCalled, false);
});

test('duplicate collection names return a conflict response', async (t) => {
  const originalCreate = Collection.create;
  Collection.create = async () => { throw Object.assign(new Error('duplicate'), { code: 11000 }); };
  t.after(() => { Collection.create = originalCreate; });
  const res = response();

  await createCollection({ body: { name: 'Tài liệu học' }, user: { _id: collectionOwnerId } }, res);

  assert.equal(res.statusCode, 409);
  assert.deepEqual(res.body, { message: 'Tên bộ sưu tập đã tồn tại' });
});

test('notification listing is scoped to the current user and bounded to 100 records', async (t) => {
  const originalFind = Notification.find;
  const originalCountDocuments = Notification.countDocuments;
  const notifications = [{ _id: 'notification-1' }];
  const calls = {};
  Notification.find = (filter) => {
    calls.filter = filter;
    return {
      sort(value) { calls.sort = value; return this; },
      limit(value) { calls.limit = value; return Promise.resolve(notifications); }
    };
  };
  Notification.countDocuments = async (filter) => {
    calls.unreadFilter = filter;
    return 2;
  };
  t.after(() => {
    Notification.find = originalFind;
    Notification.countDocuments = originalCountDocuments;
  });
  const res = response();

  await listNotifications({ user: { _id: collectionOwnerId } }, res);

  assert.deepEqual(calls.filter, { recipient: collectionOwnerId });
  assert.deepEqual(calls.sort, { createdAt: -1 });
  assert.equal(calls.limit, 100);
  assert.deepEqual(calls.unreadFilter, { recipient: collectionOwnerId, isRead: false });
  assert.deepEqual(res.body, { notifications, unreadCount: 2 });
});
