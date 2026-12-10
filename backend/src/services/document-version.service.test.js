import test from 'node:test';
import assert from 'node:assert/strict';
import Document from '../models/Document.js';
import { moderateDocumentVersion } from './document-version.service.js';

function createRepository(documents, favorites = []) {
  const state = {
    documents: documents.map((document) => ({ ...document })),
    favorites: favorites.map((favorite) => ({ ...favorite }))
  };
  let transactionTail = Promise.resolve();

  const repository = {
    state,
    async withTransaction(work) {
      const previous = transactionTail;
      let release;
      transactionTail = new Promise((resolve) => { release = resolve; });
      await previous;

      const documentsBefore = state.documents.map((document) => ({ ...document }));
      const favoritesBefore = state.favorites.map((favorite) => ({ ...favorite }));
      const transaction = {
        async findPending(id) {
          return state.documents.find((document) => document._id === id && document.status === 'pending') || null;
        },
        async findVersionFamily(candidate) {
          let root = candidate;
          while (root.previousDocument) {
            const parent = state.documents.find((document) => document._id === root.previousDocument);
            if (!parent) break;
            root = parent;
          }

          const family = [root];
          for (let index = 0; index < family.length; index += 1) {
            family.push(...state.documents.filter((document) => document.previousDocument === family[index]._id));
          }
          return { rootId: root._id, documents: family };
        },
        async lockVersionFamily(rootId) {
          const root = state.documents.find((document) => document._id === rootId);
          if (root) root.versionRevision = (root.versionRevision || 0) + 1;
        },
        async rejectPending(id, reason) {
          const document = state.documents.find((item) => item._id === id && item.status === 'pending');
          if (!document) return null;
          document.status = 'rejected';
          document.rejectionReason = reason;
          return document;
        },
        async approvePending(id) {
          const document = state.documents.find((item) => item._id === id && item.status === 'pending');
          if (!document) return null;
          document.status = 'approved';
          document.rejectionReason = '';
          return document;
        },
        async archiveApproved(familyIds, activeDocumentId) {
          for (const document of state.documents) {
            if (familyIds.includes(document._id) && document._id !== activeDocumentId && document.status === 'approved') {
              document.status = 'archived';
            }
          }
        },
        async carryFavorites(familyIds, activeDocumentId) {
          const userIds = new Set(state.favorites
            .filter((favorite) => familyIds.includes(favorite.document) && favorite.isActive !== false)
            .map((favorite) => favorite.user));
          for (const favorite of state.favorites) {
            if (familyIds.includes(favorite.document) && favorite.document !== activeDocumentId && userIds.has(favorite.user)) {
              favorite.isActive = false;
            }
          }
          for (const user of userIds) {
            const existing = state.favorites.find((favorite) => favorite.document === activeDocumentId && favorite.user === user);
            if (existing) existing.isActive = true;
            else state.favorites.push({ document: activeDocumentId, user, isActive: true });
          }
        }
      };

      try {
        return await work(transaction);
      } catch (error) {
        state.documents = documentsBefore;
        state.favorites = favoritesBefore;
        throw error;
      } finally {
        release();
      }
    }
  };

  return repository;
}

function version(_id, status, number, previousDocument = null) {
  return { _id, status, version: number, previousDocument, rejectionReason: '', versionRevision: 0 };
}

test('version documents default to pending and archived is a valid status', async () => {
  const document = new Document({
    title: 'Versioned document',
    originalName: 'notes.pdf',
    storedName: 'stored-file',
    mimeType: 'application/pdf',
    size: 10,
    owner: '64b000000000000000000001',
    previousDocument: '64b000000000000000000002'
  });

  assert.equal(document.status, 'pending');
  assert.equal(String(document.previousDocument), '64b000000000000000000002');
  document.status = 'archived';
  await assert.doesNotReject(() => document.validate());
});

test('rejecting a new version keeps the approved version active', async () => {
  const repository = createRepository([
    version('old', 'approved', 1),
    version('new', 'pending', 2, 'old')
  ]);

  const result = await moderateDocumentVersion('new', 'rejected', 'Needs corrections', repository);

  assert.equal(result.outcome, 'updated');
  assert.equal(repository.state.documents.find((document) => document._id === 'old').status, 'approved');
  assert.equal(repository.state.documents.find((document) => document._id === 'new').status, 'rejected');
});

test('approving a new version archives the prior public version and carries favorites forward', async () => {
  const repository = createRepository([
    version('old', 'approved', 1),
    version('new', 'pending', 2, 'old'),
    version('rejected', 'rejected', 2, 'old'),
    version('other-pending', 'pending', 2, 'old')
  ], [{ document: 'old', user: 'user-1', isActive: true }]);

  const result = await moderateDocumentVersion('new', 'approved', '', repository);

  assert.equal(result.outcome, 'updated');
  assert.equal(repository.state.documents.find((document) => document._id === 'old').status, 'archived');
  assert.equal(repository.state.documents.find((document) => document._id === 'new').status, 'approved');
  assert.equal(repository.state.documents.find((document) => document._id === 'rejected').status, 'rejected');
  assert.equal(repository.state.documents.find((document) => document._id === 'other-pending').status, 'pending');
  assert.equal(repository.state.favorites.some((favorite) => favorite.document === 'new' && favorite.user === 'user-1' && favorite.isActive), true);
  assert.equal(repository.state.favorites.some((favorite) => favorite.document === 'old' && favorite.user === 'user-1' && !favorite.isActive), true);
  assert.deepEqual(repository.state.documents.filter((document) => document.status === 'approved').map(({ _id }) => _id), ['new']);
});

test('concurrent approvals in one version family cannot leave duplicate public versions', async () => {
  const repository = createRepository([
    version('old', 'approved', 1),
    version('new-a', 'pending', 2, 'old'),
    version('new-b', 'pending', 2, 'old')
  ]);

  const results = await Promise.all([
    moderateDocumentVersion('new-a', 'approved', '', repository),
    moderateDocumentVersion('new-b', 'approved', '', repository)
  ]);

  assert.deepEqual(results.map(({ outcome }) => outcome), ['updated', 'updated']);
  assert.equal(repository.state.documents.filter((document) => document.status === 'approved').length, 1);
  assert.equal(repository.state.documents.find((document) => document._id === 'old').status, 'archived');
});

test('concurrent approvals sharing a non-public root are serialized too', async () => {
  const repository = createRepository([
    version('root', 'pending', 1),
    version('new-a', 'pending', 2, 'root'),
    version('new-b', 'pending', 2, 'root')
  ]);

  await Promise.all([
    moderateDocumentVersion('new-a', 'approved', '', repository),
    moderateDocumentVersion('new-b', 'approved', '', repository)
  ]);

  assert.equal(repository.state.documents.filter((document) => document.status === 'approved').length, 1);
  assert.equal(repository.state.documents.find((document) => document._id === 'root').versionRevision, 2);
});

test('an older pending version cannot replace an already approved newer version', async () => {
  const repository = createRepository([
    version('old', 'archived', 1),
    version('middle', 'pending', 2, 'old'),
    version('newest', 'approved', 3, 'middle')
  ]);

  const result = await moderateDocumentVersion('middle', 'approved', '', repository);

  assert.equal(result.outcome, 'stale');
  assert.equal(repository.state.documents.find((document) => document._id === 'middle').status, 'pending');
  assert.equal(repository.state.documents.find((document) => document._id === 'newest').status, 'approved');
});

test('a removed favorite from an archived version is not restored on a later approval', async () => {
  const repository = createRepository([
    version('old', 'archived', 1),
    version('current', 'approved', 2, 'old'),
    version('next', 'pending', 3, 'current')
  ], [
    { document: 'old', user: 'user-1', isActive: false },
    { document: 'current', user: 'user-1', isActive: false }
  ]);

  await moderateDocumentVersion('next', 'approved', '', repository);

  assert.equal(repository.state.favorites.some((favorite) => favorite.document === 'next' && favorite.user === 'user-1' && favorite.isActive), false);
});
