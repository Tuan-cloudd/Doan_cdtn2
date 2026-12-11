import { useEffect, useId, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, getErrorMessage } from '../services/api.js';
import Autocomplete from '../components/Autocomplete.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Upload() {
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [universities, setUniversities] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [universityDraft, setUniversityDraft] = useState('');
  const [universitySelected, setUniversitySelected] = useState(true);
  const [subjectDraft, setSubjectDraft] = useState('');
  const [selectedFileName, setSelectedFileName] = useState('');
  const fileInputId = useId();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const replaceId = searchParams.get('replace');
  useEffect(() => {
    Promise.all([
      api.get('/categories'),
      api.get('/categories/universities')
    ])
      .then(([categoryResult, universityResult]) => {
        const categoryList = categoryResult.data.categories || [];
        setCategories(categoryList);
        setSubjects(categoryList.filter((category) => category.type === 'subject').map((category) => category.name));
        setUniversities(universityResult.data.universities || []);
        if (!replaceId) {
          setUniversityDraft(user?.university || '');
          setUniversitySelected(Boolean(user?.university));
        }
      })
      .catch((err) => setError(getErrorMessage(err)));
  }, [replaceId, user?.university]);
  useEffect(() => {
    if (!replaceId) return;
    api.get(`/users/documents/${replaceId}`)
      .then(({ data }) => {
        setUniversityDraft(data.document.university || user?.university || '');
        setUniversitySelected(true);
        setSubjectDraft(data.document.subject || '');
      })
      .catch((err) => setError(getErrorMessage(err)));
  }, [replaceId, user?.university]);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setSuccess('');
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set('university', universityDraft);
    formData.set('subject', subjectDraft);
    if (universityDraft && !universitySelected) {
      setBusy(false);
      setError('Vui lòng chọn trường đại học từ danh sách hoặc để trống.');
      return;
    }
    try {
      const endpoint = replaceId ? `/documents/${replaceId}/version` : '/documents';
      const { data } = await api.post(endpoint, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setSuccess(data.message);
      form.reset();
      setSelectedFileName('');
      window.setTimeout(() => navigate('/profile'), 1400);
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setBusy(false); }
  }
  const options = (type) => categories.filter((category) => category.type === type);
  return <div className="page-wrap max-w-4xl py-12">
    <div className="mb-8"><p className="mb-2 text-xs font-bold uppercase tracking-[.15em] text-brand-600">{replaceId ? 'Cập nhật phiên bản' : 'Đóng góp cho cộng đồng'}</p><h1 className="section-title">{replaceId ? 'Đăng phiên bản mới' : 'Chia sẻ tài liệu'}</h1><p className="mt-2 text-sm text-muted">Tài liệu sẽ được quản trị viên kiểm duyệt trước khi xuất hiện công khai.</p></div>
    <form onSubmit={submit} className="card space-y-6 p-6 sm:p-8">
      {error && <p className="notice-error">{error}</p>}{success && <p className="notice-success">{success}</p>}
      <div>
        <label className="label" htmlFor={fileInputId}>Tệp tài liệu *</label>
        <div className="mt-2 flex min-h-12 items-center gap-3 rounded-xl border border-slate-200 bg-white px-2 py-2 transition focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100">
          <input
            id={fileInputId}
            className="sr-only"
            type="file"
            name="file"
            accept=".pdf,.xls,.xlsx,.docx,.pptx,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation"
            required
            onChange={(event) => setSelectedFileName(event.target.files?.[0]?.name || '')}
          />
          <label htmlFor={fileInputId} className="button-secondary !px-3 !py-2 text-sm">Chọn tệp</label>
          <span className="min-w-0 truncate text-sm text-muted" role="status">
            {selectedFileName || 'Chưa có tệp nào được chọn'}
          </span>
        </div>
        <p className="mt-2 text-xs text-muted">PDF, XLS, XLSX, DOCX hoặc PPTX · tối đa 20 MB</p>
      </div>
      <label className="block"><span className="label">Tiêu đề *</span><input className="field" name="title" required maxLength="180" placeholder="Ví dụ: Giáo trình Cơ sở dữ liệu nâng cao" /></label>
      <label className="block"><span className="label">Mô tả</span><textarea className="field min-h-28 resize-y" name="description" maxLength="3000" placeholder="Giới thiệu nội dung và đối tượng phù hợp…" /></label>
      {replaceId && <label className="block"><span className="label">Ghi chú phiên bản</span><textarea className="field min-h-20" name="versionNote" maxLength="1000" placeholder="Những nội dung đã cập nhật trong phiên bản này…" /></label>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Autocomplete
          label="Trường đại học"
          name="university"
          value={universityDraft}
          options={universities}
          placeholder="Gõ tên trường đại học..."
          onChange={setUniversityDraft}
          onSelectionChange={setUniversitySelected}
        />
        <Autocomplete
          label="Môn học"
          name="subject"
          value={subjectDraft}
          options={subjects}
          placeholder="Gõ hoặc chọn môn học..."
          allowFreeText
          required
          onChange={setSubjectDraft}
        />
        <CategoryField name="documentType" label="Loại tài liệu" options={options('documentType')} required />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
        <Link to="/search" className="text-sm font-semibold text-muted hover:text-ink">Hủy</Link>
        <button className="button-primary" disabled={busy}>{busy ? 'Đang tải lên…' : 'Gửi duyệt tài liệu →'}</button>
      </div>
    </form>
  </div>;
}

function CategoryField({ name, label, options, required = false }) {
  return <label className="block"><span className="label">{label}{required ? ' *' : ''}</span>{options.length
    ? <select className="field" name={name} required={required}><option value="">Chọn {label.toLowerCase()}</option>{options.map((item) => <option key={item._id} value={item.name}>{item.name}</option>)}</select>
    : <p className="rounded-xl bg-slate-50 px-3 py-3 text-sm text-muted">Chưa có danh mục {label.toLowerCase()} phù hợp.</p>}</label>;
}
