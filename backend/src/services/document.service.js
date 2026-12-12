import Comment from '../models/Comment.js';
import Rating from '../models/Rating.js';
import Favorite from '../models/Favorite.js';
import Download from '../models/Download.js';
import Collection from '../models/Collection.js';
import Report from '../models/Report.js';
import Notification from '../models/Notification.js';
import { deleteDocumentFile } from './document-file.service.js';

export async function removeDocumentData(document) {
  await Promise.all([
    Comment.deleteMany({ document: document._id }),
    Rating.deleteMany({ document: document._id }),
    Favorite.deleteMany({ document: document._id }),
    Download.deleteMany({ document: document._id }),
    Report.deleteMany({ document: document._id }),
    Collection.updateMany(
      { documents: document._id },
      { $pull: { documents: document._id } }
    ),
    Notification.deleteMany({ link: `/documents/${document._id}` })
  ]);
  await deleteDocumentFile(document.storedName);
}
