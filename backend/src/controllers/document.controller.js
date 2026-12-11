import Document from '../models/Document.js';
import Comment from '../models/Comment.js';
import Rating from '../models/Rating.js';
import Favorite from '../models/Favorite.js';
import Download from '../models/Download.js';
import Notification from '../models/Notification.js';
import Category from '../models/Category.js';
import Subject from '../models/Subject.js';
import User from '../models/User.js';
import { isValidUniversity, normalizeSearchText } from '../data/hcmUniversities.js';
import {
  buildAccentInsensitivePattern,
  buildDocumentSearchClauses,
  splitSearchTerms
} from '../utils/search.js';
import { parsePageSize } from '../utils/pagination.js';
import { deleteGridFsDocumentFile, getDocumentFile, storeDocumentFile } from '../services/document-file.service.js';

const cardPopulate = { path: 'owner', select: 'name' };

function buildSearchText(document, ownerName = '') {
  const raw = [
    document.title,
    document.originalName,
    document.description,
    document.university,
    document.subject,
    document.documentType,
    document.faculty,
    document.major,
    ownerName
  ].filter(Boolean).join(' ');
  const normalized = normalizeSearchText(raw).replace(/\s+/g, '');
  return `${normalizeSearchText(raw)} ${normalized}`;
}

async function createDocumentWithFile(fields, file) {
  const storedName = await storeDocumentFile(file.buffer, file.originalname, file.mimetype);
  try {
    const documentFields = {
      ...fields,
      originalName: file.originalname,
      storedName,
      mimeType: file.mimetype,
      size: file.size
    };
    documentFields.searchText = buildSearchText(documentFields, fields.ownerName);
    return await Document.create({
      ...documentFields
    });
  } catch (error) {
    try {
      await deleteGridFsDocumentFile(storedName);
    } catch (cleanupError) {
      console.error('Unable to remove an orphaned GridFS file:', cleanupError);
    }
    throw error;
  }
}

function pipeDocumentFile(file, res, next) {
  file.stream.once('error', (error) => {
    if (res.headersSent) {
      res.destroy(error);
      return;
    }
    next(error);
  });
  file.stream.pipe(res);
}

export async function listDocuments(req, res) {
  const {
    q, subject, major, faculty, type, university, owner,
    dateFrom, dateTo, datePreset, fileFormat,
    sort = 'newest', page = '1', limit = '10'
  } = req.query;
  const pageNumber = Math.max(1, Number.parseInt(page, 10) || 1);
  const pageSize = parsePageSize(limit);
  const filter = { status: 'approved' };
  const formatMimeTypes = {
    pdf: ['application/pdf'],
    word: ['application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    powerpoint: ['application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
    excel: ['application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
  };
  if (fileFormat && formatMimeTypes[fileFormat]) filter.mimeType = { $in: formatMimeTypes[fileFormat] };
  for (const [key, value] of Object.entries({ subject, major, faculty, university, documentType: type })) {
    if (!value) continue;
    const values = String(value).split(',').map((item) => item.trim()).filter(Boolean);
    filter[key] = values.length > 1 ? { $in: values } : values[0];
  }
  const searchTerms = splitSearchTerms(typeof q === 'string' ? q.slice(0, 120) : '');
  if (searchTerms.length) {
    const userSearchTerms = [...new Set(searchTerms.filter((term) => Array.from(term).length > 1))];
    const users = userSearchTerms.length
      ? await User.find({
        $or: userSearchTerms.map((term) => ({
          name: { $regex: buildAccentInsensitivePattern(term), $options: 'i' }
        }))
      }).select('_id name').lean()
      : [];
    const ownerIdsByTerm = new Map(userSearchTerms.map((term) => {
      const matcher = new RegExp(buildAccentInsensitivePattern(term), 'i');
      return [term, users.filter((user) => matcher.test(user.name)).map((user) => user._id)];
    }));
    filter.$and = buildDocumentSearchClauses(searchTerms, ownerIdsByTerm);
  }
  if (owner?.trim()) {
    const ownerTerms = splitSearchTerms(String(owner).slice(0, 120));
    const ids = ownerTerms.length
      ? (await User.find({
        $and: ownerTerms.map((term) => ({
          name: { $regex: buildAccentInsensitivePattern(term), $options: 'i' }
        }))
      }).select('_id').lean()).map((user) => user._id)
      : [];
    filter.owner = ids.length ? { $in: ids } : { $in: [] };
  }
  if (datePreset || dateFrom || dateTo) {
    const now = new Date();
    const vietnamOffset = 7 * 60;
    const localNow = new Date(now.getTime() + vietnamOffset * 60 * 1000);
    const startOfLocalDay = new Date(Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), localNow.getUTCDate()) - vietnamOffset * 60 * 1000);
    let start;
    let end;
    if (datePreset === 'today') {
      start = startOfLocalDay;
      end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    } else if (datePreset === 'yesterday') {
      end = startOfLocalDay;
      start = new Date(end.getTime() - 24 * 60 * 60 * 1000);
    } else if (datePreset === '7days') {
      start = new Date(startOfLocalDay.getTime() - 6 * 24 * 60 * 60 * 1000);
      end = new Date(startOfLocalDay.getTime() + 24 * 60 * 60 * 1000);
    } else if (datePreset === '30days') {
      start = new Date(startOfLocalDay.getTime() - 29 * 24 * 60 * 60 * 1000);
      end = new Date(startOfLocalDay.getTime() + 24 * 60 * 60 * 1000);
    } else if (datePreset === 'week') {
      const day = (startOfLocalDay.getUTCDay() + 6) % 7;
      start = new Date(startOfLocalDay.getTime() - day * 24 * 60 * 60 * 1000);
      end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
    } else if (datePreset === 'month') {
      start = new Date(Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), 1) - vietnamOffset * 60 * 1000);
      end = new Date(Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth() + 1, 1) - vietnamOffset * 60 * 1000);
    }
    if (dateFrom && dateTo) {
      if (dateFrom > dateTo) return res.status(400).json({ message: 'Ngày bắt đầu không được lớn hơn ngày kết thúc' });
      start = new Date(`${dateFrom}T00:00:00+07:00`);
      end = new Date(`${dateTo}T00:00:00+07:00`);
      end = new Date(end.getTime() + 24 * 60 * 60 * 1000);
    } else if (dateFrom) {
      start = new Date(`${dateFrom}T00:00:00+07:00`);
    } else if (dateTo) {
      end = new Date(`${dateTo}T00:00:00+07:00`);
      end = new Date(end.getTime() + 24 * 60 * 60 * 1000);
    }
    if (start && end) filter.createdAt = { $gte: start, $lt: end };
    else if (start) filter.createdAt = { $gte: start };
    else if (end) filter.createdAt = { $lt: end };
  }
  const sortBy = sort === 'popular' ? { downloads: -1, createdAt: -1 } : sort === 'rated' ? { averageRating: -1, ratingCount: -1 } : { createdAt: -1 };
  const [documents, total] = await Promise.all([
    Document.find(filter).populate(cardPopulate).sort(sortBy).skip((pageNumber - 1) * pageSize).limit(pageSize),
    Document.countDocuments(filter)
  ]);
  res.json({ documents, pagination: { page: pageNumber, limit: pageSize, total, pages: Math.ceil(total / pageSize) } });
}

export async function getDocument(req, res) {
  const document = await Document.findOne({ _id: req.params.id, status: 'approved' }).populate(cardPopulate);
  if (!document) return res.status(404).json({ message: 'Không tìm thấy tài liệu' });
  const [comments, ratings, isFavorite] = await Promise.all([
    Comment.find({ document: document._id }).populate('user', 'name').sort({ createdAt: -1 }).limit(100),
    Rating.find({ document: document._id }).select('user value'),
    req.user ? Favorite.exists({ document: document._id, user: req.user._id, isActive: { $ne: false } }) : false
  ]);
  res.json({ document, comments, ratings, isFavorite: Boolean(isFavorite) });
}

export async function createDocument(req, res) {
  if (!req.file) return res.status(400).json({ message: 'Vui lòng chọn tệp tài liệu' });
  const { title, description, university, faculty, major, subject, documentType, keywords } = req.body;
  if (!title?.trim()) return res.status(400).json({ message: 'Tiêu đề là bắt buộc' });
  if (title.trim().length > 180) return res.status(400).json({ message: 'Tiêu đề không được vượt quá 180 ký tự' });
  let normalizedSubject = typeof subject === 'string' ? subject.trim().slice(0, 160) : '';
  if (!normalizedSubject) return res.status(400).json({ message: 'Bạn vui lòng chọn hoặc nhập môn học.' });
  if (typeof description === 'string' && description.length > 3000) return res.status(400).json({ message: 'Mô tả không được vượt quá 3000 ký tự' });
  if (typeof university === 'string' && university.trim() && !isValidUniversity(university)) {
    return res.status(400).json({ message: 'Vui lòng chọn trường đại học từ danh sách' });
  }
  if (typeof documentType === 'string' && documentType.trim()) {
    const validType = await Category.exists({ name: documentType.trim(), type: 'documentType' });
    if (!validType) return res.status(400).json({ message: 'Loại tài liệu không hợp lệ' });
  }
  const escapedSubject = normalizedSubject.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let subjectRecord = await Subject.findOne({ name: { $regex: `^${escapedSubject}$`, $options: 'i' } });
  if (!subjectRecord) subjectRecord = await Subject.create({ name: normalizedSubject });
  normalizedSubject = subjectRecord.name;
  const keywordList = typeof keywords === 'string'
    ? keywords.split(',').map((word) => word.trim().toLowerCase()).filter(Boolean).slice(0, 20)
    : [];
  const document = await createDocumentWithFile({
    title: title.trim(), description: typeof description === 'string' ? description.trim() : '',
    university: typeof university === 'string' ? university.trim() : '',
    faculty, major, subject: normalizedSubject, documentType,
    keywords: keywordList,
    owner: req.user._id,
    ownerName: req.user.name
  }, req.file);
  res.status(201).json({ document, message: 'Tài liệu đã được gửi để quản trị viên duyệt' });
}

export async function createDocumentVersion(req, res) {
  if (!req.file) return res.status(400).json({ message: 'Vui lòng chọn tệp phiên bản mới' });
  const previous = await Document.findOne({ _id: req.params.id, owner: req.user._id });
  if (!previous) return res.status(404).json({ message: 'Không tìm thấy tài liệu của bạn' });
  const title = String(req.body.title || previous.title).trim();
  if (!title) return res.status(400).json({ message: 'Tiêu đề là bắt buộc' });
  if (title.length > 180) return res.status(400).json({ message: 'Tiêu đề không được vượt quá 180 ký tự' });
  const university = req.body.university !== undefined ? String(req.body.university).trim() : previous.university || '';
  if (university && !isValidUniversity(university)) return res.status(400).json({ message: 'Vui lòng chọn trường đại học từ danh sách' });
  const documentType = req.body.documentType !== undefined ? String(req.body.documentType).trim() : previous.documentType || '';
  if (documentType) {
    const validType = await Category.exists({ name: documentType, type: 'documentType' });
    if (!validType) return res.status(400).json({ message: 'Loại tài liệu không hợp lệ' });
  }
  let subject = req.body.subject !== undefined ? String(req.body.subject).trim().slice(0, 160) : previous.subject || '';
  if (!subject) return res.status(400).json({ message: 'Bạn vui lòng chọn hoặc nhập môn học.' });
  const escapedSubject = subject.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let subjectRecord = await Subject.findOne({ name: { $regex: `^${escapedSubject}$`, $options: 'i' } });
  if (!subjectRecord) subjectRecord = await Subject.create({ name: subject });
  subject = subjectRecord.name;
  const keywordList = typeof req.body.keywords === 'string'
    ? req.body.keywords.split(',').map((word) => word.trim().toLowerCase()).filter(Boolean).slice(0, 20)
    : previous.keywords;
  const document = await createDocumentWithFile({
    title,
    description: req.body.description !== undefined ? String(req.body.description).trim().slice(0, 3000) : previous.description,
    faculty: req.body.faculty || previous.faculty,
    major: req.body.major || previous.major,
    university,
    subject,
    documentType,
    keywords: keywordList,
    owner: req.user._id,
    ownerName: req.user.name,
    status: 'pending',
    version: (previous.version || 1) + 1,
    previousDocument: previous._id,
    versionNote: String(req.body.versionNote || '').trim().slice(0, 1000)
  }, req.file);
  res.status(201).json({ document, message: 'Phiên bản mới đã được gửi để quản trị viên duyệt' });
}

export async function downloadDocument(req, res, next) {
  const document = await Document.findOne({ _id: req.params.id, status: 'approved' });
  if (!document) return res.status(404).json({ message: 'Không tìm thấy tài liệu' });
  const file = await getDocumentFile(document.storedName);
  if (!file) return res.status(404).json({ message: 'Tệp tài liệu không còn tồn tại' });
  document.downloads += 1;
  await Promise.all([
    document.save(),
    Download.create({ document: document._id, user: req.user._id })
  ]);
  res.setHeader('Content-Type', document.mimeType);
  res.attachment(document.originalName);
  pipeDocumentFile(file, res, next);
}

export async function previewDocument(req, res, next) {
  const document = await Document.findOne({ _id: req.params.id, status: 'approved' });
  if (!document) return res.status(404).json({ message: 'Không tìm thấy tài liệu' });
  const file = await getDocumentFile(document.storedName);
  if (!file) return res.status(404).json({ message: 'Tệp tài liệu không còn tồn tại' });
  res.setHeader('Content-Type', document.mimeType);
  res.setHeader('Content-Length', file.length);
  res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(document.originalName)}`);
  if (document.mimeType === 'application/pdf') {
    const clientOrigin = new URL(process.env.CLIENT_URL || 'http://localhost:5173').origin;
    res.removeHeader('X-Frame-Options');
    res.setHeader('Content-Security-Policy', `frame-ancestors 'self' ${clientOrigin}`);
  }
  pipeDocumentFile(file, res, next);
}

export async function addComment(req, res) {
  const document = await Document.findOne({ _id: req.params.id, status: 'approved' });
  if (!document) return res.status(404).json({ message: 'Không tìm thấy tài liệu' });
  const text = req.body.text?.trim();
  if (!text || text.length > 2000) return res.status(400).json({ message: 'Bình luận phải từ 1 đến 2000 ký tự' });
  const comment = await Comment.create({ document: document._id, user: req.user._id, text });
  await comment.populate('user', 'name');
  if (document.owner.toString() !== req.user._id.toString()) {
    await Notification.create({
      recipient: document.owner,
      type: 'comment',
      title: 'Có bình luận mới',
      message: `${req.user.name} đã bình luận trên tài liệu "${document.title}".`,
      link: `/documents/${document._id}`
    });
  }
  res.status(201).json({ comment });
}

export async function rateDocument(req, res) {
  const document = await Document.findOne({ _id: req.params.id, status: 'approved' });
  if (!document) return res.status(404).json({ message: 'Không tìm thấy tài liệu' });
  const value = Number(req.body.value);
  if (!Number.isInteger(value) || value < 1 || value > 5) return res.status(400).json({ message: 'Điểm đánh giá phải từ 1 đến 5' });
  await Rating.findOneAndUpdate(
    { document: document._id, user: req.user._id },
    { value },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
  );
  const aggregate = await Rating.aggregate([
    { $match: { document: document._id } },
    { $group: { _id: null, average: { $avg: '$value' }, count: { $sum: 1 } } }
  ]);
  document.averageRating = aggregate[0]?.average || 0;
  document.ratingCount = aggregate[0]?.count || 0;
  await document.save();
  res.json({ averageRating: document.averageRating, ratingCount: document.ratingCount });
}

export async function toggleFavorite(req, res) {
  const document = await Document.findOne({ _id: req.params.id, status: 'approved' });
  if (!document) return res.status(404).json({ message: 'Không tìm thấy tài liệu' });
  const favorite = await Favorite.findOne({ document: document._id, user: req.user._id });
  if (favorite && favorite.isActive !== false) {
    favorite.isActive = false;
    await favorite.save();
    return res.json({ isFavorite: false });
  }
  if (favorite) {
    favorite.isActive = true;
    await favorite.save();
  } else {
    await Favorite.create({ document: document._id, user: req.user._id });
  }
  res.json({ isFavorite: true });
}
