import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Document from '../models/Document.js';
import Favorite from '../models/Favorite.js';
import { removeDocumentData } from '../services/document.service.js';
import { isValidUniversity } from '../data/hcmUniversities.js';
import Subject from '../models/Subject.js';
import Category from '../models/Category.js';

function publicProfile(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    bio: user.bio,
    university: user.university || ''
  };
}

export async function updateProfile(req, res) {
  const { name, bio, university } = req.body;
  if (typeof name !== 'string' || !name.trim()) return res.status(400).json({ message: 'Họ tên không được để trống' });
  if (university !== undefined && typeof university !== 'string') {
    return res.status(400).json({ message: 'Trường đại học không hợp lệ' });
  }
  if (typeof university === 'string' && university.trim() && !isValidUniversity(university)) {
    return res.status(400).json({ message: 'Vui lòng chọn một trường đại học từ danh sách' });
  }
  req.user.name = name.trim();
  req.user.bio = typeof bio === 'string' ? bio.trim().slice(0, 500) : req.user.bio;
  if (typeof university === 'string') req.user.university = university.trim();
  await req.user.save();
  res.json({ user: publicProfile(req.user) });
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!await bcrypt.compare(currentPassword || '', user.passwordHash)) return res.status(400).json({ message: 'Mật khẩu hiện tại không chính xác' });
  if (typeof newPassword !== 'string' || newPassword.length < 8) return res.status(400).json({ message: 'Mật khẩu mới cần ít nhất 8 ký tự' });
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();
  res.json({ message: 'Đã đổi mật khẩu' });
}

export async function myDocuments(req, res) {
  const documents = await Document.find({ owner: req.user._id }).sort({ createdAt: -1 });
  res.json({ documents });
}

export async function getMyDocument(req, res) {
  const document = await Document.findOne({ _id: req.params.id, owner: req.user._id })
    .select('title description originalName university faculty major subject documentType keywords status');
  if (!document) return res.status(404).json({ message: 'Không tìm thấy tài liệu của bạn' });
  res.json({ document });
}

export async function updateMyDocument(req, res) {
  const document = await Document.findOne({ _id: req.params.id, owner: req.user._id });
  if (!document) return res.status(404).json({ message: 'Không tìm thấy tài liệu của bạn' });

  if (typeof req.body.title !== 'string' || !req.body.title.trim()) {
    return res.status(400).json({ message: 'Tiêu đề là bắt buộc' });
  }
  if (req.body.title.trim().length > 180) {
    return res.status(400).json({ message: 'Tiêu đề không được vượt quá 180 ký tự' });
  }
  if (req.body.description !== undefined && typeof req.body.description !== 'string') {
    return res.status(400).json({ message: 'Mô tả không hợp lệ' });
  }
  if (typeof req.body.description === 'string' && req.body.description.length > 3000) {
    return res.status(400).json({ message: 'Mô tả không được vượt quá 3000 ký tự' });
  }

  document.title = req.body.title.trim();
  if (typeof req.body.description === 'string') document.description = req.body.description.trim();
  for (const field of ['faculty', 'major', 'subject', 'documentType', 'university']) {
    if (req.body[field] !== undefined && typeof req.body[field] !== 'string') {
      return res.status(400).json({ message: 'Thông tin phân loại tài liệu không hợp lệ' });
    }
    if (typeof req.body[field] === 'string') document[field] = req.body[field].trim();
  }
  if (document.university && !isValidUniversity(document.university)) {
    return res.status(400).json({ message: 'Vui lòng chọn trường đại học từ danh sách' });
  }
  if (document.documentType) {
    const validType = await Category.exists({ name: document.documentType, type: 'documentType' });
    if (!validType) return res.status(400).json({ message: 'Loại tài liệu không hợp lệ' });
  }
  if (document.subject) {
    const escaped = document.subject.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let subjectRecord = await Subject.findOne({ name: { $regex: `^${escaped}$`, $options: 'i' } });
    if (!subjectRecord) subjectRecord = await Subject.create({ name: document.subject });
    document.subject = subjectRecord.name;
  }
  if (req.body.keywords !== undefined && typeof req.body.keywords !== 'string') {
    return res.status(400).json({ message: 'Từ khóa không hợp lệ' });
  }
  if (typeof req.body.keywords === 'string') {
    document.keywords = req.body.keywords.split(',').map((word) => word.trim().toLowerCase()).filter(Boolean).slice(0, 20);
  }
  const searchRaw = [document.title, document.originalName, document.description, document.university, document.subject, document.documentType, document.faculty, document.major, req.user.name].filter(Boolean).join(' ');
  const searchNormalized = searchRaw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
  document.searchText = `${searchNormalized} ${searchNormalized.replace(/\s+/g, '')}`;
  document.ownerName = req.user.name;

  await document.save();
  res.json({ document, message: 'Thông tin tài liệu đã được cập nhật' });
}

export async function deleteMyDocument(req, res) {
  const document = await Document.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!document) return res.status(404).json({ message: 'Không tìm thấy tài liệu của bạn' });
  await removeDocumentData(document);
  res.json({ message: 'Đã xóa tài liệu đã đăng tải' });
}

export async function myFavorites(req, res) {
  const favorites = await Favorite.find({ user: req.user._id, isActive: { $ne: false } }).populate({
    path: 'document',
    match: { status: 'approved' },
    populate: { path: 'owner', select: 'name' }
  }).sort({ createdAt: -1 });
  res.json({ documents: favorites.map((item) => item.document).filter(Boolean) });
}
