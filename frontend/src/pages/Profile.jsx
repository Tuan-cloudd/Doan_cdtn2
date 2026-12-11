import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api, getErrorMessage } from '../services/api.js';
import { formatDate } from '../utils/date.js';
import Autocomplete from '../components/Autocomplete.jsx';

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [documents, setDocuments] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [passwordNotice, setPasswordNotice] = useState('');
  const [passwordNoticeType, setPasswordNoticeType] = useState('success');
  const [noticeType, setNoticeType] = useState('success');
  const [universities, setUniversities] = useState([]);
  const [universityDraft, setUniversityDraft] = useState(user?.university || '');
  const [universitySelected, setUniversitySelected] = useState(Boolean(user?.university));
  const [universityLoading, setUniversityLoading] = useState(false);
  useEffect(() => { api.get('/users/documents').then(({ data }) => setDocuments(data.documents)).catch((err) => setError(getErrorMessage(err))); }, []);
  useEffect(() => {
    setUniversityDraft(user?.university || '');
    setUniversitySelected(Boolean(user?.university));
  }, [user?.university]);
  useEffect(() => {
    setUniversityLoading(true);
    api.get('/categories/universities')
      .then(({ data }) => setUniversities(data.universities || []))
      .catch(() => setUniversities([]))
      .finally(() => setUniversityLoading(false));
  }, []);
  async function updateProfile(event) {
    event.preventDefault(); setNotice(''); setNoticeType('success');
    if (universityDraft && !universitySelected) {
      setNoticeType('error');
      setNotice('Vui lòng chọn trường đại học từ danh sách.');
      return;
    }
    try {
      const values = Object.fromEntries(new FormData(event.currentTarget));
      const { data } = await api.put('/users/profile', { ...values, university: universityDraft });
      setUser(data.user); setNoticeType('success'); setNotice('Thông tin đã được cập nhật.');
    } catch (err) { setNoticeType('error'); setNotice(getErrorMessage(err)); }
  }
  async function updatePassword(event) {
    event.preventDefault(); setPasswordNotice('');
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    if (values.newPassword !== values.confirmPassword) {
      setPasswordNoticeType('error');
      setPasswordNotice('Mật khẩu mới xác nhận chưa khớp.');
      return;
    }
    if (!window.confirm('Bạn có chắc chắn muốn đổi mật khẩu mới không?')) return;
    try {
      await api.put('/users/password', { currentPassword: values.currentPassword, newPassword: values.newPassword });
      form.reset();
      setPasswordNoticeType('success');
      setPasswordNotice('Đã đổi mật khẩu.');
    } catch (err) {
      setPasswordNoticeType('error');
      setPasswordNotice(getErrorMessage(err));
    }
  }
  function logoutAccount() {
    logout();
    navigate('/');
  }
  async function deleteDocument(document) {
    if (!window.confirm(`Xóa tài liệu "${document.title}"?`)) return;
    try {
      await api.delete(`/users/documents/${document._id}`);
      setDocuments((items) => items.filter((item) => item._id !== document._id));
      setError('');
    } catch (err) { setError(getErrorMessage(err)); }
  }
  return <div className="page-wrap py-12">
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div><p className="mb-2 text-xs font-bold uppercase tracking-[.15em] text-brand-600">Tài khoản của bạn</p><h1 className="section-title">Xin chào, {user.name}</h1></div>
      <div className="flex flex-wrap gap-3">
        <Link to="/favorites" className="button-secondary">♡ Tài liệu yêu thích</Link>
        <button type="button" onClick={logoutAccount} className="button-secondary !border-rose-200 !text-rose-600 hover:!border-rose-300">Thoát tài khoản</button>
      </div>
    </div>
    <div className="mb-6 flex flex-wrap gap-3"><Link to="/collections" className="button-secondary !px-4 !py-2.5">▤ Bộ sưu tập & lịch sử</Link></div>
    <div className="grid items-start gap-6 lg:grid-cols-[.8fr_1.2fr]">
      <div className="space-y-6">
        <form className="card space-y-4 p-6" onSubmit={updateProfile}>
          <h2 className="text-lg font-extrabold">Thông tin cá nhân</h2>{notice && <p className={noticeType === 'error' ? 'notice-error' : 'notice-success'}>{notice}</p>}
          <label className="block"><span className="label">Họ tên</span><input className="field" name="name" defaultValue={user.name} required maxLength="80" /></label>
          <label className="block"><span className="label">Email</span><input className="field bg-slate-50" value={user.email} disabled /></label>
          <Autocomplete
            label="Trường đại học"
            name="university"
            value={universityDraft}
            options={universities}
            loading={universityLoading}
            placeholder="Gõ tên trường đại học..."
            onChange={setUniversityDraft}
            onSelectionChange={setUniversitySelected}
          />
          <label className="block"><span className="label">Giới thiệu</span><textarea className="field min-h-24" name="bio" defaultValue={user.bio} maxLength="500" /></label>
          <button className="button-primary">Lưu thay đổi</button>
        </form>
        <details className="card">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-6">
            <span>
              <strong className="block text-lg">Đổi mật khẩu</strong>
              <span className="mt-1 block text-sm text-muted">Mở phần này khi bạn muốn cập nhật mật khẩu.</span>
            </span>
            <span className="text-muted">⌄</span>
          </summary>
          <form className="space-y-4 border-t border-slate-100 px-6 pb-6 pt-5" onSubmit={updatePassword}>
            {passwordNotice && <p className={passwordNoticeType === 'error' ? 'notice-error' : 'notice-success'} role="status">{passwordNotice}</p>}
            <label className="block"><span className="label">Mật khẩu hiện tại</span><input className="field" name="currentPassword" type="password" autoComplete="current-password" required /></label>
            <label className="block"><span className="label">Mật khẩu mới</span><input className="field" name="newPassword" type="password" minLength="8" autoComplete="new-password" required /></label>
            <label className="block"><span className="label">Xác nhận mật khẩu mới</span><input className="field" name="confirmPassword" type="password" minLength="8" autoComplete="new-password" required /></label>
            <button type="submit" className="button-secondary">Cập nhật mật khẩu</button>
          </form>
        </details>
      </div>
      <section className="card p-6">
        <div className="mb-5 flex items-center justify-between"><div><h2 className="text-lg font-extrabold">Tài liệu đã đăng tải</h2><p className="mt-1 text-sm text-muted">{documents.length} tài liệu</p></div><Link to="/upload" className="button-primary !px-4 !py-2.5">+ Tải lên</Link></div>
        {error && <p className="notice-error">{error}</p>}
        <div className="divide-y divide-slate-100">{documents.map((document) => <article key={document._id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0">
          <div className="min-w-0 flex-1"><h3 className="truncate font-bold text-ink">{document.title}</h3><p className="mt-1 text-xs text-muted">{document.subject || document.documentType || 'Tài liệu'} · {formatDate(document.createdAt)}</p>{document.status === 'rejected' && document.rejectionReason && <p className="mt-1 text-xs text-rose-600">Lý do: {document.rejectionReason}</p>}</div>
          <StatusBadge status={document.status} />
          {document.status === 'approved' && <Link to={`/documents/${document._id}`} className="text-sm font-bold text-brand-600">Xem</Link>}
          {document.status === 'approved' && <Link to={`/upload?replace=${document._id}`} className="text-sm font-bold text-brand-600">Phiên bản mới</Link>}
          <Link to={`/documents/${document._id}/edit`} className="text-sm font-bold text-brand-600">Chỉnh sửa thông tin</Link>
          <button onClick={() => deleteDocument(document)} className="text-sm font-bold text-rose-600 hover:text-rose-700">Xóa</button>
        </article>)}
        {!documents.length && !error && <div className="rounded-xl bg-slate-50 py-12 text-center text-sm text-muted">Bạn chưa đăng tải tài liệu nào.</div>}
        </div>
      </section>
    </div>
  </div>;
}

export function StatusBadge({ status }) {
  const styles = {
    pending: 'bg-amber-50 text-amber-700',
    approved: 'bg-emerald-50 text-emerald-700',
    rejected: 'bg-rose-50 text-rose-700',
    archived: 'bg-slate-100 text-slate-600'
  };

  const labels = {
    pending: 'Chờ duyệt',
    approved: 'Đã duyệt',
    rejected: 'Từ chối',
    archived: 'Đã lưu trữ'
  };

  return (
    <span className={`rounded-full px-3 py-1 text-xs font-bold ${styles[status] || 'bg-slate-100 text-slate-600'}`}>
      {labels[status] || status}
    </span>
  );
}