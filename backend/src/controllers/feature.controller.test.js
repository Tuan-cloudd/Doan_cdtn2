import test from 'node:test';
import assert from 'node:assert/strict';
import Collection from '../models/Collection.js';
import Document from '../models/Document.js';
import { addDocumentToCollection, getCollection, removeDocumentFromCollection } from './feature.controller.js';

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
