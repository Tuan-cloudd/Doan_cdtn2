import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, getErrorMessage } from '../services/api.js';
import Autocomplete from '../components/Autocomplete.jsx';

export default function EditDocument() {
  const { id } = useParams();
  const [document, setDocument] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [universities, setUniversities] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [universityDraft, setUniversityDraft] = useState('');
  const [universitySelected, setUniversitySelected] = useState(true);
  const [subjectDraft, setSubjectDraft] = useState('');

  useEffect(() => {
    let cancelled = false;
    setDocument(null);
    setError('');
    api.get(`/users/documents/${id}`)
      .then(({ data }) => {
        if (!cancelled) {
          setDocument(data.document);
          setUniversityDraft(data.document.university || '');
          setUniversitySelected(true);
          setSubjectDraft(data.document.subject || '');
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err));
      });
    return () => { cancelled = true; };
  }, [id]);
  useEffect(() => {
    api.get('/categories/universities').then(({ data }) => setUniversities(data.universities || [])).catch(() => setUniversities([]));
    api.get('/categories').then(({ data }) => setSubjects((data.categories || []).filter((item) => item.type === 'subject').map((item) => item.name))).catch(() => setSubjects([]));
  }, []);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    const values = Object.fromEntries(new FormData(event.currentTarget));
    values.university = universityDraft;
    values.subject = subjectDraft;
    if (universityDraft && !universitySelected) {
      setBusy(false);
      setError('Vui lòng chọn trường đại học từ danh sách hoặc để trống.');
      return;
    }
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
        <Autocomplete
          label="Trường đại học"
          value={universityDraft}
          options={universities}
          placeholder="Gõ tên trường đại học..."
          onChange={setUniversityDraft}
          onSelectionChange={setUniversitySelected}
        />
        <label className="block"><span className="label">Khoa</span><input className="field" name="faculty" defaultValue={document.faculty || ''} /></label>
        <label className="block"><span className="label">Ngành học</span><input className="field" name="major" defaultValue={document.major || ''} /></label>
        <Autocomplete
          label="Môn học"
          name="subject"
          value={subjectDraft}
          options={subjects}
          allowFreeText
          onChange={setSubjectDraft}
        />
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
