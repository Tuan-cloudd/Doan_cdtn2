import User from '../models/User.js';
import Document from '../models/Document.js';
import Comment from '../models/Comment.js';
import Download from '../models/Download.js';
import { removeDocumentData } from '../services/document.service.js';
import { moderateDocumentVersion } from '../services/document-version.service.js';
import Notification from '../models/Notification.js';
import Report from '../models/Report.js';

const vietnamOffsetMs = 7 * 60 * 60 * 1000;

function getDashboardPeriod(months, now = new Date()) {
  const allowedPeriods = [6, 12, 24];
  const period = allowedPeriods.includes(Number(months)) ? Number(months) : 12;
  const vietnamNow = new Date(now.getTime() + vietnamOffsetMs);
  const year = vietnamNow.getUTCFullYear();
  const month = vietnamNow.getUTCMonth();
  const start = new Date(Date.UTC(year, month - period + 1, 1) - vietnamOffsetMs);
  const end = new Date(Date.UTC(year, month + 1, 1) - vietnamOffsetMs);
  const monthsList = Array.from({ length: period }, (_, index) => {
    const date = new Date(Date.UTC(year, month - period + 1 + index, 1));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  });
  return { period, start, end, monthsList };
}

function monthlyCountPipeline(field, start, end) {
  return [
    { $match: { [field]: { $gte: start, $lt: end } } },
    {
      $group: {
        _id: {
          $dateToString: {
            format: '%Y-%m',
            date: `$${field}`,
            timezone: '+07:00'
          }
        },
        count: { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ];
}

export async function dashboard(req, res) {
  const { period, start, end, monthsList } = getDashboardPeriod(req.query.months);
  const [
    users,
    documents,
    pending,
    downloads,
    popularDocuments,
    latestDocuments,
    documentStatuses,
    userRoles,
    userActivity,
    documentActivity,
    downloadActivity,
    topSubjects,
    ratingSummary
  ] = await Promise.all([
    User.countDocuments(),
    Document.countDocuments({ status: 'approved' }),
    Document.countDocuments({ status: 'pending' }),
    Download.countDocuments(),
    Document.find({ status: 'approved' }).populate('owner', 'name').sort({ downloads: -1 }).limit(5),
    Document.find({ status: 'approved' }).populate('owner', 'name').sort({ createdAt: -1 }).limit(5),
    Document.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    User.aggregate(monthlyCountPipeline('createdAt', start, end)),
    Document.aggregate(monthlyCountPipeline('createdAt', start, end)),
    Download.aggregate(monthlyCountPipeline('downloadedAt', start, end)),
    Document.aggregate([
      { $match: { status: 'approved', subject: { $nin: ['', null] } } },
      { $group: { _id: '$subject', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 6 }
    ]),
    Document.aggregate([
      { $match: { status: 'approved', ratingCount: { $gt: 0 } } },
      {
        $group: {
          _id: null,
          count: { $sum: '$ratingCount' },
          weightedRating: { $sum: { $multiply: ['$averageRating', '$ratingCount'] } }
        }
      }
    ])
  ]);
  const activityByMonth = new Map(monthsList.map((month) => [month, {
    month,
    users: 0,
    documents: 0,
    downloads: 0
  }]));
  for (const [field, entries] of [
    ['users', userActivity],
    ['documents', documentActivity],
    ['downloads', downloadActivity]
  ]) {
    for (const entry of entries) {
      const month = activityByMonth.get(entry._id);
      if (month) month[field] = entry.count;
    }
  }
  const statusCounts = new Map(documentStatuses.map(({ _id, count }) => [_id, count]));
  const roleCounts = new Map(userRoles.map(({ _id, count }) => [_id, count]));
  const totalRatings = ratingSummary[0]?.count || 0;
  res.json({
    periodMonths: period,
    stats: {
      users,
      documents,
      pending,
      downloads,
      averageRating: totalRatings
        ? ratingSummary[0].weightedRating / totalRatings
        : 0,
      ratingCount: totalRatings
    },
    charts: {
      monthlyActivity: [...activityByMonth.values()],
      documentStatuses: ['approved', 'pending', 'rejected', 'archived'].map((status) => ({
        status,
        count: statusCounts.get(status) || 0
      })),
      userRoles: ['user', 'admin'].map((role) => ({
        role,
        count: roleCounts.get(role) || 0
      })),
      topSubjects: topSubjects.map(({ _id, count }) => ({ subject: _id, count }))
    },
    popularDocuments,
    latestDocuments
  });
}

export async function listUsers(_req, res) {
  const users = await User.find().select('name email role isActive createdAt').sort({ createdAt: -1 }).limit(200);
  res.json({ users });
}

export async function setUserStatus(req, res) {
  if (req.params.id === req.user._id.toString()) return res.status(400).json({ message: 'Không thể khóa tài khoản đang sử dụng' });
  if (typeof req.body.isActive !== 'boolean') return res.status(400).json({ message: 'Trạng thái tài khoản không hợp lệ' });
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng' });
  user.isActive = req.body.isActive;
  await user.save();
  res.json({ user: { id: user._id, name: user.name, isActive: user.isActive } });
}

export async function listPendingDocuments(_req, res) {
  const documents = await Document.find({ status: 'pending' }).populate('owner', 'name email').sort({ createdAt: 1 });
  res.json({ documents });
}

export async function listDocuments(_req, res) {
  const documents = await Document.find({ status: { $ne: 'archived' } })
    .populate('owner', 'name email')
    .sort({ createdAt: -1 })
    .limit(300);
  res.json({ documents });
}

export async function moderateDocument(req, res) {
  const status = req.body.status;
  if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ message: 'Trạng thái duyệt không hợp lệ' });
  const result = await moderateDocumentVersion(
    req.params.id,
    status,
    status === 'rejected' ? String(req.body.reason || '').trim().slice(0, 500) : ''
  );
  if (result.outcome === 'not-pending') {
    const exists = await Document.exists({ _id: req.params.id });
    if (!exists) return res.status(404).json({ message: 'Không tìm thấy tài liệu' });
    return res.status(409).json({ message: 'Tài liệu đã được xử lý trước đó' });
  }
  if (result.outcome === 'stale') {
    return res.status(409).json({ message: 'Không thể duyệt phiên bản cũ hơn phiên bản đã được công khai' });
  }
  const { document } = result;
  await Notification.create({
    recipient: document.owner,
    type: status === 'approved' ? 'document_approved' : 'document_rejected',
    title: status === 'approved' ? 'Tài liệu đã được duyệt' : 'Tài liệu bị từ chối',
    message: status === 'approved'
      ? `Tài liệu "${document.title}" đã được công khai.`
      : `Tài liệu "${document.title}" không được duyệt${document.rejectionReason ? `: ${document.rejectionReason}` : '.'}`,
    link: `/documents/${document._id}`
  });
  res.json({ document });
}

export async function deleteDocument(req, res) {
  const document = await Document.findByIdAndDelete(req.params.id);
  if (!document) return res.status(404).json({ message: 'Không tìm thấy tài liệu' });
  await removeDocumentData(document);
  res.json({ message: 'Đã xóa tài liệu và dữ liệu liên quan' });
}

export async function listComments(_req, res) {
  const comments = await Comment.find().populate('user', 'name').populate('document', 'title').sort({ createdAt: -1 }).limit(200);
  res.json({ comments });
}

export async function deleteComment(req, res) {
  const comment = await Comment.findByIdAndDelete(req.params.commentId);
  if (!comment) return res.status(404).json({ message: 'Không tìm thấy bình luận' });
  res.json({ message: 'Đã xóa bình luận' });
}

export async function listReports(_req, res) {
  const reports = await Report.find().populate('document', 'title status').populate('reporter', 'name email').sort({ createdAt: -1 }).limit(300);
  res.json({ reports });
}

export async function updateReport(req, res) {
  if (!['reviewed', 'dismissed'].includes(req.body.status)) return res.status(400).json({ message: 'Trạng thái xử lý không hợp lệ' });
  const report = await Report.findById(req.params.id);
  if (!report) return res.status(404).json({ message: 'Không tìm thấy báo cáo' });
  report.status = req.body.status;
  report.adminNote = String(req.body.adminNote || '').trim().slice(0, 1000);
  await report.save();
  res.json({ report });
}
