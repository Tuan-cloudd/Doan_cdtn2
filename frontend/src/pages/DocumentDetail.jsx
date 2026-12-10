import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api, fileUrl, getErrorMessage } from '../services/api.js';
import OfficeDocumentPreview from '../components/OfficeDocumentPreview.jsx';
import { formatDate } from '../utils/date.js';

export default function DocumentDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const [notice, setNotice] = useState('');
  const [collections, setCollections] = useState([]);
  const load = () => api.get(`/documents/${id}`).then(({ data: result }) => setData(result)).catch((err) => setError(getErrorMessage(err)));
  useEffect(() => { load(); }, [id]);
  useEffect(() => {
    if (user) api.get('/features/collections').then(({ data }) => setCollections(data.collections)).catch(() => {});
  }, [user]);
  async function submitComment(event) {
    event.preventDefault(); setBusy(true); setNotice('');
    const form = event.currentTarget;
    try {
      await api.post(`/documents/${id}/comments`, { text: new FormData(form).get('text') });
      form.reset(); setNotice('Bình luận đã được đăng.'); await load();
    } catch (err) { setNotice(getErrorMessage(err)); }
    finally { setBusy(false); }
  }
  async function rate(value) {
    try { await api.put(`/documents/${id}/rating`, { value }); setNotice('Cảm ơn bạn đã đánh giá!'); await load(); }
    catch (err) { setNotice(getErrorMessage(err)); }
  }
  async function favorite() {
    try {
      const { data: result } = await api.post(`/documents/${id}/favorite`);
      setData((current) => ({ ...current, isFavorite: result.isFavorite }));
    } catch (err) { setNotice(getErrorMessage(err)); }
  }
  async function report(event) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await api.post(`/features/documents/${id}/reports`, Object.fromEntries(new FormData(form)));
      setNotice('Báo cáo đã được gửi cho quản trị viên.');
      form.reset();
    } catch (err) { setNotice(getErrorMessage(err)); }
  }
  async function toggleInCollection(collectionId) {
    try {
      await api.post(`/features/collections/${collectionId}/documents/${id}`);
      setCollections((items) => items.map((item) => item._id === collectionId
        ? { ...item, documents: item.documents?.some((doc) => doc._id === id)
          ? item.documents.filter((doc) => doc._id !== id)
          : [...(item.documents || []), document] }
        : item));
    } catch (err) { setNotice(getErrorMessage(err)); }
  }
  async function downloadDocument() {
    setDownloading(true);
    setDownloadError('');
    try {
      const { data: file } = await api.get(`/documents/${id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(file);
      const link = window.document.createElement('a');
      link.href = url;
      link.download = document.originalName;
      window.document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setDownloadError(err.response?.status === 401
        ? 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.'
        : getErrorMessage(err));
    } finally {
      setDownloading(false);
    }
  }
  if (error) return <div className="page-wrap py-20"><p className="notice-error">{error}</p><Link className="mt-4 inline-block text-brand-600" to="/search">← Quay lại tìm kiếm</Link></div>;
  if (!data) return <div className="page-wrap py-24 text-center text-muted">Đang tải tài liệu…</div>;
  const { document, comments } = data;
  const pdf = document.mimeType === 'application/pdf';
  const fileName = document.originalName.toLowerCase();
  const officeFormat = document.mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || fileName.endsWith('.docx')
    ? 'docx'
    : document.mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' || fileName.endsWith('.pptx')
      ? 'pptx'
      : document.mimeType === 'application/vnd.ms-excel' || fileName.endsWith('.xls')
        ? 'xls'
        : document.mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' || fileName.endsWith('.xlsx')
          ? 'xlsx'
          : null;
  return <div className="page-wrap py-10">
    <Link to="/search" className="mb-6 inline-block text-sm font-semibold text-muted hover:text-brand-600">← Quay lại thư viện</Link>
    <div className="grid min-w-0 items-start gap-7 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 max-w-full">
        <div className="card p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl"><div className="mb-3 flex flex-wrap gap-2"><span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">{document.documentType || 'Tài liệu'}</span><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">Đã duyệt</span></div>
              <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-ink">{document.title}</h1>
              <p className="mt-3 text-sm text-muted">Đăng bởi <strong className="text-ink">{document.owner?.name}</strong> · {formatDate(document.createdAt)}</p>
            </div>
            <div className="flex items-center gap-2">
              {user && String(user.id) === String(document.owner?._id) && <Link to={`/documents/${document._id}/edit`} className="button-secondary !px-3 !py-2">Chỉnh sửa thông tin</Link>}
              <button onClick={favorite} disabled={!user} title={!user ? 'Đăng nhập để lưu yêu thích' : ''} className="button-secondary !px-3 !py-2 text-lg">{data.isFavorite ? '♥' : '♡'}</button>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-4 text-sm sm:grid-cols-4">
            <Meta label="Môn học" value={document.subject || '—'} /><Meta label="Ngành" value={document.major || '—'} /><Meta label="Lượt tải" value={document.downloads} /><Meta label="Đánh giá" value={`${Number(document.averageRating || 0).toFixed(1)} / 5`} />
          </div>
          <h2 className="mt-7 font-bold text-ink">Mô tả tài liệu</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-muted">{document.description || 'Chưa có mô tả.'}</p>
          {document.keywords?.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{document.keywords.map((keyword) => <span className="rounded-md bg-blue-50 px-2.5 py-1 text-xs text-brand-700" key={keyword}>#{keyword}</span>)}</div>}
        </div>
        {pdf
          ? <div className="card mt-6 overflow-hidden"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-3"><h2 className="font-bold">Xem trước PDF</h2><a href={`${fileUrl(document._id)}#toolbar=1`} target="_blank" rel="noreferrer" className="text-sm font-bold text-brand-600">Mở toàn màn hình ↗</a></div><iframe title={`Xem trước ${document.title}`} src={`${fileUrl(document._id)}#toolbar=0`} className="h-[620px] w-full bg-slate-100" /></div>
          : officeFormat
            ? <OfficeDocumentPreview documentId={document._id} format={officeFormat} />
            : <div className="card mt-6 flex items-center gap-4 p-5"><span className="grid h-12 w-12 place-items-center rounded-xl bg-amber-50 text-2xl">▱</span><div><h2 className="font-bold text-ink">Tệp {document.originalName}</h2><p className="mt-1 text-xs text-muted">Xem trước trực tuyến chưa hỗ trợ định dạng này.</p></div></div>}
        <section className="card mt-6 p-6">
          <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold">Đánh giá & bình luận</h2><span className="text-amber-500">★ {Number(document.averageRating || 0).toFixed(1)} <span className="text-xs text-muted">({document.ratingCount})</span></span></div>
          <div className="mt-4 flex items-center gap-2"><span className="text-sm text-muted">Đánh giá tài liệu:</span>{[1, 2, 3, 4, 5].map((value) => <button key={value} aria-label={`Đánh giá ${value} sao`} disabled={!user} onClick={() => rate(value)} className="text-2xl text-amber-400 transition hover:scale-110 disabled:opacity-40">★</button>)}</div>
          {notice && <p className="mt-3 text-sm text-brand-700">{notice}</p>}
          {user ? <form onSubmit={submitComment} className="mt-5 flex flex-col gap-3 sm:flex-row"><input className="field flex-1" name="text" maxLength="2000" required placeholder="Chia sẻ nhận xét của bạn…" /><button className="button-primary" disabled={busy}>{busy ? 'Đang gửi…' : 'Gửi bình luận'}</button></form> : <p className="mt-4 text-sm text-muted"><Link to="/login" className="font-bold text-brand-600">Đăng nhập</Link> để đánh giá và bình luận.</p>}
          <div className="mt-6 divide-y divide-slate-100">{comments.map((comment) => <article key={comment._id} className="py-4 first:pt-0"><div className="flex items-center justify-between"><strong className="text-sm text-ink">{comment.user?.name || 'Thành viên'}</strong><time className="text-xs text-muted">{formatDate(comment.createdAt)}</time></div><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{comment.text}</p></article>)}{!comments.length && <p className="py-5 text-sm text-muted">Chưa có bình luận nào.</p>}</div>
        </section>
      </div>
      <aside className="card sticky top-24 p-5">
        <h2 className="font-extrabold text-ink">Tải tài liệu</h2>
        <p className="mt-2 break-all text-sm text-muted">{document.originalName}</p>
        <p className="mt-1 text-xs text-muted">{(document.size / (1024 * 1024)).toFixed(2)} MB · {document.downloads} lượt tải</p>
        {user
          ? <button type="button" onClick={downloadDocument} disabled={downloading} className="button-primary mt-5 w-full">{downloading ? 'Đang tải xuống…' : '↓ Tải xuống'}</button>
          : <Link to="/login" className="button-primary mt-5 w-full">Đăng nhập để tải xuống</Link>}
        {downloadError && <p className="mt-2 text-sm text-rose-600" role="alert">{downloadError}</p>}
        {user && <div className="mt-5 border-t border-slate-100 pt-4">
          <h3 className="mb-2 text-sm font-bold">Thêm vào bộ sưu tập</h3>
          {collections.length ? <div className="space-y-2">{collections.map((collection) => <button key={collection._id} onClick={() => toggleInCollection(collection._id)} className="flex w-full items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
            <span>{collection.name}</span><span className="font-bold text-brand-600">{collection.documents?.some((item) => item._id === document._id) ? '✓' : '+'}</span>
          </button>)}</div> : <Link to="/collections" className="text-sm font-bold text-brand-600">Tạo bộ sưu tập</Link>}
        </div>}
        {user && <form onSubmit={report} className="mt-5 border-t border-slate-100 pt-4">
          <h3 className="mb-2 text-sm font-bold">Báo cáo tài liệu</h3>
          <select className="field" name="reason" required><option value="">Chọn lý do</option><option value="copyright">Vi phạm bản quyền</option><option value="spam">Spam</option><option value="wrong_subject">Sai môn học</option><option value="inappropriate">Nội dung không phù hợp</option><option value="other">Khác</option></select>
          <textarea className="field mt-2 min-h-16" name="details" maxLength="1000" placeholder="Thông tin bổ sung" />
          <button className="mt-2 w-full rounded-lg border border-rose-200 px-3 py-2 text-sm font-bold text-rose-600">Gửi báo cáo</button>
        </form>}
        <div className="mt-5 border-t border-slate-100 pt-4 text-xs leading-5 text-muted">Tài liệu được cộng đồng chia sẻ. Vui lòng tôn trọng bản quyền và quy định học thuật.</div>
      </aside>
    </div>
  </div>;
}

function Meta({ label, value }) {
  return <div><p className="text-[11px] uppercase tracking-wide text-muted">{label}</p><p className="mt-1 truncate font-semibold text-ink">{value}</p></div>;
}
