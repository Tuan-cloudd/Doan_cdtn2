import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, getErrorMessage } from '../services/api.js';

export default function EditDocument() {
  const { id } = useParams();
  const [document, setDocument] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setDocument(null);
    setError('');
    api.get(`/users/documents/${id}`)
      .then(({ data }) => {
        if (!cancelled) setDocument(data.document);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err));
      });
    return () => { cancelled = true; };
  }, [id]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const { data } = await api.put(`/users/documents/${id}`, values);
      setDocument(data.document);
      setNotice(data.message);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (error && !document) {
    return <div className="page-wrap max-w-3xl py-12">
      <p className="notice-error">{error}</p>
      <Link to="/profile" className="mt-4 inline-block text-sm font-bold text-brand-600">← Quay lại hồ sơ</Link>
    </div>;
  }
  if (!document) return <div className="page-wrap py-24 text-center text-muted">Đang tải thông tin tài liệu…</div>;

  const backTo = document.status === 'approved' ? `/documents/${document._id}` : '/profile';

  return <div className="page-wrap max-w-3xl py-12">
    <Link to={backTo} className="mb-6 inline-block text-sm font-semibold text-muted hover:text-brand-600">← Quay lại</Link>
    <div className="mb-8">
      <p className="mb-2 text-xs font-bold uppercase tracking-[.15em] text-brand-600">Quản lý tài liệu</p>
      <h1 className="section-title">Chỉnh sửa thông tin</h1>
      <p className="mt-2 text-sm text-muted">{document.originalName}</p>
    </div>
    <form onSubmit={submit} className="card space-y-5 p-6 sm:p-8">
      {error && <p className="notice-error">{error}</p>}
      {notice && <p className="notice-success">{notice}</p>}
      <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-muted">
        Thông tin được cập nhật trực tiếp và trạng thái duyệt sẽ được giữ nguyên. Tệp hiện tại không bị thay đổi; để thay tệp, hãy chọn “Phiên bản mới” trong hồ sơ.
      </p>
      <label className="block"><span className="label">Tiêu đề *</span><input className="field" name="title" defaultValue={document.title} required maxLength="180" /></label>
      <label className="block"><span className="label">Mô tả</span><textarea className="field min-h-32 resize-y" name="description" defaultValue={document.description || ''} maxLength="3000" /></label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block"><span className="label">Khoa</span><input className="field" name="faculty" defaultValue={document.faculty || ''} /></label>
        <label className="block"><span className="label">Ngành học</span><input className="field" name="major" defaultValue={document.major || ''} /></label>
        <label className="block"><span className="label">Môn học</span><input className="field" name="subject" defaultValue={document.subject || ''} /></label>
        <label className="block"><span className="label">Loại tài liệu</span><input className="field" name="documentType" defaultValue={document.documentType || ''} /></label>
      </div>
      <label className="block"><span className="label">Từ khóa</span><input className="field" name="keywords" defaultValue={document.keywords?.join(', ') || ''} placeholder="Các từ khóa cách nhau bằng dấu phẩy" /></label>
      <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
        <Link to={backTo} className="button-secondary">Hủy</Link>
        <button type="submit" className="button-primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu thay đổi'}</button>
      </div>
    </form>
  </div>;
}
