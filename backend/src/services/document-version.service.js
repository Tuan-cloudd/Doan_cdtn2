import mongoose from 'mongoose';
import Document from '../models/Document.js';
import Favorite from '../models/Favorite.js';

function createMongoTransaction(session) {
  async function findVersionFamily(candidate) {
    let root = candidate;
    const seen = new Set([String(candidate._id)]);

    while (root.previousDocument) {
      const parentId = String(root.previousDocument);
      if (seen.has(parentId)) {
        throw Object.assign(new Error('Chuỗi phiên bản tài liệu không hợp lệ'), { status: 409 });
      }

      const parent = await Document.findById(parentId)
        .select('_id previousDocument')
        .session(session)
        .lean();
      if (!parent) break;

      seen.add(parentId);
      root = parent;
    }

    const familyIds = [root._id];
    let frontier = [root._id];
    while (frontier.length) {
      const children = await Document.find({ previousDocument: { $in: frontier } })
        .select('_id')
        .session(session)
        .lean();
      frontier = children.map((child) => child._id).filter((id) => {
        const key = String(id);
        if (seen.has(key)) return false;
        seen.add(key);
        familyIds.push(id);
        return true;
      });
    }

    const documents = await Document.find({ _id: { $in: familyIds } })
      .select('_id version status')
      .session(session)
      .lean();
    return { rootId: root._id, documents };
  }

  return {
    findPending(documentId) {
      return Document.findOne({ _id: documentId, status: 'pending' }).session(session);
    },
    findVersionFamily: (candidate) => findVersionFamily(candidate),
    lockVersionFamily(rootId) {
      return Document.updateOne({ _id: rootId }, { $inc: { versionRevision: 1 } }, { session, timestamps: false });
    },
    rejectPending(documentId, reason) {
      return Document.findOneAndUpdate(
        { _id: documentId, status: 'pending' },
        { $set: { status: 'rejected', rejectionReason: reason } },
        { returnDocument: 'after', runValidators: true, session }
      );
    },
    approvePending(documentId) {
      return Document.findOneAndUpdate(
        { _id: documentId, status: 'pending' },
        { $set: { status: 'approved', rejectionReason: '' } },
        { returnDocument: 'after', runValidators: true, session }
      );
    },
    archiveApproved(familyIds, activeDocumentId) {
      return Document.updateMany(
        { _id: { $in: familyIds, $ne: activeDocumentId }, status: 'approved' },
        { $set: { status: 'archived' } },
        { runValidators: true, session }
      );
    },
    async carryFavorites(familyIds, activeDocumentId) {
      const favorites = await Favorite.find({ document: { $in: familyIds }, isActive: { $ne: false } })
        .select('user document')
        .session(session)
        .lean();
      const userIds = [...new Set(favorites.map((favorite) => String(favorite.user)))];
      if (!userIds.length) return;

      await Favorite.updateMany(
        { document: { $in: familyIds, $ne: activeDocumentId }, user: { $in: userIds }, isActive: { $ne: false } },
        { $set: { isActive: false } },
        { session }
      );
      await Favorite.bulkWrite(userIds.map((userId) => ({
        updateOne: {
          filter: { document: activeDocumentId, user: userId },
          update: {
            $set: { isActive: true },
            $setOnInsert: { document: activeDocumentId, user: userId }
          },
          upsert: true
        }
      })), { session });
    }
  };
}

function createMongoRepository() {
  return {
    async withTransaction(work) {
      const session = await mongoose.startSession();
      try {
        return await session.withTransaction(() => work(createMongoTransaction(session)));
      } finally {
        await session.endSession();
      }
    }
  };
}

export async function moderateDocumentVersion(documentId, status, reason, repository = createMongoRepository()) {
  return repository.withTransaction(async (transaction) => {
    const candidate = await transaction.findPending(documentId);
    if (!candidate) return { outcome: 'not-pending' };

    if (status === 'rejected') {
      const document = await transaction.rejectPending(documentId, reason);
      return document ? { outcome: 'updated', document } : { outcome: 'not-pending' };
    }

    const { rootId, documents: family } = await transaction.findVersionFamily(candidate);
    if (family.some((document) => document.status === 'approved' && document.version > candidate.version)) {
      return { outcome: 'stale', document: candidate };
    }

    await transaction.lockVersionFamily(rootId);
    const document = await transaction.approvePending(documentId);
    if (!document) return { outcome: 'not-pending' };

    const familyIds = family.map((item) => item._id);
    await transaction.archiveApproved(familyIds, document._id);
    await transaction.carryFavorites(familyIds, document._id);
    return { outcome: 'updated', document };
  });
}
