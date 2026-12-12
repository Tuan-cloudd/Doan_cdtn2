import { useEffect, useState } from 'react';
import { api, getErrorMessage } from '../services/api.js';
import DocumentGrid from '../components/DocumentGrid.jsx';
import {
  ActivityLineChart,
  DistributionPieChart,
  getRoleChartEntries,
  getStatusChartEntries,
  MonthlyDownloadChart,
  SubjectBarChart
} from '../components/AdminCharts.jsx';
import { formatDate } from '../utils/date.js';

const tabs = [['overview', 'Tổng quan'], ['queue', 'Duyệt tài liệu'], ['documents', 'Tài liệu'], ['users', 'Người dùng'], ['categories', 'Danh mục'], ['comments', 'Bình luận'], ['reports', 'Báo cáo']];

export default function Admin() {
  const [tab, setTab] = useState('overview');
  const [periodMonths, setPeriodMonths] = useState('12');
  const [dashboard, setDashboard] = useState(null);
  const [pending, setPending] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [users, setUsers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [comments, setComments] = useState([]);
  const [reports, setReports] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const load = async (target = tab) => {
    setError('');
    try {
      if (target === 'overview') setDashboard((await api.get(`/admin/dashboard?months=${periodMonths}`)).data);
      if (target === 'queue') setPending((await api.get('/admin/documents/pending')).data.documents);
      if (target === 'documents') setDocuments((await api.get('/admin/documents')).data.documents);
      if (target === 'users') setUsers((await api.get('/admin/users')).data.users);
      if (target === 'categories') setCategories((await api.get('/categories')).data.categories);
      if (target === 'comments') setComments((await api.get('/admin/comments')).data.comments);
      if (target === 'reports') setReports((await api.get('/admin/reports')).data.reports);
    } catch (err) { setError(getErrorMessage(err)); }
  };
  useEffect(() => { load(tab); }, [tab, periodMonths]);
  async function moderate(id, status) {
    try { await api.patch(`/admin/documents/${id}/moderate`, { status }); setPending((items) => items.filter((item) => item._id !== id)); setMessage(status === 'approved' ? 'Đã duyệt tài liệu.' : 'Đã từ chối tài liệu.'); }
    catch (err) { setError(getErrorMessage(err)); }
  }
  async function removeDocument(id) {
    if (!window.confirm('Xóa tài liệu và dữ liệu liên quan?')) return;
    try { await api.delete(`/admin/documents/${id}`); setPending((items) => items.filter((item) => item._id !== id)); setDocuments((items) => items.filter((item) => item._id !== id)); setMessage('Đã xóa tài liệu.'); }
    catch (err) { setError(getErrorMessage(err)); }
  }
  async function deleteReportedDocument(report) {
    if (!window.confirm(`Xóa tài liệu "${report.document?.title || ''}"?`)) return;
    try {
      await api.delete(`/admin/documents/${report.document._id}`);
      setReports((items) => items.map((item) => item.document?._id === report.document._id
        ? { ...item, document: null, status: 'reviewed', adminNote: 'Tài liệu đã bị xóa bởi quản trị viên' }
        : item));
      setDocuments((items) => items.filter((item) => item._id !== report.document._id));
      setMessage('Đã xóa tài liệu vi phạm.');
    } catch (err) { setError(getErrorMessage(err)); }
  }
  async function toggleUser(user) {
    try { await api.patch(`/admin/users/${user._id}/status`, { isActive: !user.isActive }); setUsers((items) => items.map((item) => item._id === user._id ? { ...item, isActive: !item.isActive } : item)); }
    catch (err) { setError(getErrorMessage(err)); }
  }
  async function deleteComment(id) {
    if (!window.confirm('Xóa bình luận này?')) return;
    try { await api.delete(`/admin/comments/${id}`); setComments((items) => items.filter((item) => item._id !== id)); }
    catch (err) { setError(getErrorMessage(err)); }
  }
  return <div className="page-wrap py-10">
    <div className="mb-8"><p className="mb-2 text-xs font-bold uppercase tracking-[.15em] text-brand-600">Bảng điều khiển</p><h1 className="section-title">Quản trị hệ thống</h1></div>
    <div className="mb-6 flex gap-2 overflow-x-auto border-b border-blue-100 pb-3">{tabs.map(([key, label]) => <button key={key} onClick={() => setTab(key)} className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-bold ${tab === key ? 'bg-brand-600 text-white' : 'bg-white text-muted hover:text-ink'}`}>{label}</button>)}</div>
    {error && <p className="notice-error mb-4">{error}</p>}{message && <p className="notice-success mb-4">{message}</p>}
    {tab === 'overview' && <Overview data={dashboard} periodMonths={periodMonths} onPeriodChange={setPeriodMonths} />}
    {tab === 'queue' && <div className="space-y-4">{pending.map((doc) => <article className="card flex flex-wrap items-center justify-between gap-4 p-5" key={doc._id}><div className="min-w-0 flex-1"><h2 className="font-bold text-ink">{doc.title}</h2><p className="mt-1 text-sm text-muted">{doc.owner?.name} · {doc.owner?.email} · {doc.originalName}</p><p className="mt-2 line-clamp-2 text-sm text-slate-600">{doc.description}</p></div><div className="flex gap-2"><button className="button-primary !px-3 !py-2" onClick={() => moderate(doc._id, 'approved')}>Duyệt</button><button className="button-secondary !px-3 !py-2" onClick={() => moderate(doc._id, 'rejected')}>Từ chối</button><button className="rounded-lg px-3 text-rose-600 hover:bg-rose-50" onClick={() => removeDocument(doc._id)}>Xóa</button></div></article>)}{!pending.length && <Empty text="Không có tài liệu nào đang chờ duyệt." />}</div>}
    {tab === 'documents' && <div className="card divide-y divide-slate-100 p-5">{documents.map((doc) => <article key={doc._id} className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0"><div className="min-w-0 flex-1"><h2 className="font-bold text-ink">{doc.title}</h2><p className="mt-1 text-sm text-muted">{doc.owner?.name} · {doc.owner?.email} · {formatDate(doc.createdAt)}</p><p className="mt-2 text-xs font-bold text-brand-700">{doc.status === 'approved' ? 'Đã duyệt' : doc.status === 'rejected' ? 'Đã từ chối' : 'Đang chờ duyệt'}</p></div><button onClick={() => removeDocument(doc._id)} className="rounded-lg px-3 py-2 text-sm font-bold text-rose-600 hover:bg-rose-50">Xóa tài liệu</button></article>)}{!documents.length && <Empty text="Chưa có tài liệu." />}</div>}
    {tab === 'users' && <div className="card overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-muted"><tr><th className="p-4">Người dùng</th><th className="p-4">Vai trò</th><th className="p-4">Trạng thái</th><th className="p-4">Ngày tham gia</th><th className="p-4"></th></tr></thead><tbody className="divide-y divide-slate-100">{users.map((user) => <tr key={user._id}><td className="p-4"><strong>{user.name}</strong><p className="text-xs text-muted">{user.email}</p></td><td className="p-4">{user.role === 'admin' ? 'Quản trị viên' : 'Người dùng'}</td><td className="p-4">{user.isActive ? 'Đang hoạt động' : 'Đã khóa'}</td><td className="p-4">{formatDate(user.createdAt)}</td><td className="p-4">{user.role !== 'admin' && <button className="font-bold text-brand-600" onClick={() => toggleUser(user)}>{user.isActive ? 'Khóa' : 'Mở khóa'}</button>}</td></tr>)}</tbody></table></div></div>}
    {tab === 'categories' && <CategoryManager categories={categories} reload={() => load('categories')} setError={setError} setMessage={setMessage} />}
    {tab === 'comments' && <div className="card divide-y divide-slate-100 p-5">{comments.map((comment) => <article key={comment._id} className="flex items-start justify-between gap-4 py-4 first:pt-0"><div><p className="text-sm font-bold">{comment.user?.name} <span className="font-normal text-muted">trên</span> {comment.document?.title || 'Tài liệu đã xóa'}</p><p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{comment.text}</p><time className="mt-1 block text-xs text-muted">{formatDate(comment.createdAt)}</time></div><button onClick={() => deleteComment(comment._id)} className="text-sm font-bold text-rose-600">Xóa</button></article>)}{!comments.length && <Empty text="Chưa có bình luận." />}</div>}
    {tab === 'reports' && <div className="card divide-y divide-slate-100 p-5">{reports.map((report) => <article key={report._id} className="flex flex-wrap items-start justify-between gap-4 py-4 first:pt-0">
      <div className="min-w-0 flex-1"><p className="text-sm"><strong>{report.reporter?.name}</strong> báo cáo <strong>{report.document?.title || 'Tài liệu đã xóa'}</strong></p><p className="mt-1 text-xs text-muted">Lý do: {report.reason} · {formatDate(report.createdAt)}</p>{report.details && <p className="mt-2 text-sm text-slate-600">{report.details}</p>}<p className="mt-2 text-xs font-bold text-amber-700">{report.status}</p></div>
      <div className="flex gap-2">{report.status === 'pending' && <><button onClick={async () => { await api.patch(`/admin/reports/${report._id}`, { status: 'reviewed', adminNote: 'Đã xử lý báo cáo' }); setReports((items) => items.map((item) => item._id === report._id ? { ...item, status: 'reviewed' } : item)); }} className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">Đã xử lý</button><button onClick={async () => { await api.patch(`/admin/reports/${report._id}`, { status: 'dismissed', adminNote: 'Báo cáo không hợp lệ' }); setReports((items) => items.map((item) => item._id === report._id ? { ...item, status: 'dismissed' } : item)); }} className="rounded-lg bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600">Bỏ qua</button></>}{report.document && <button onClick={() => deleteReportedDocument(report)} className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">Xóa tài liệu</button>}</div>
    </article>)}{!reports.length && <Empty text="Chưa có báo cáo vi phạm." />}</div>}
  </div>;
}

function Overview({ data, periodMonths, onPeriodChange }) {
  if (!data) return <p className="py-16 text-center text-muted">Đang tải thống kê…</p>;
  const stats = data.stats;
  const statCards = [
    ['Người dùng', stats.users, '♙'],
    ['Tài liệu công khai', stats.documents, '▱'],
    ['Chờ duyệt', stats.pending, '◷'],
    ['Lượt tải', stats.downloads, '↓'],
    ['Điểm đánh giá TB', `${stats.averageRating.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} / 5`, '★', `${stats.ratingCount.toLocaleString('vi-VN')} lượt đánh giá`]
  ];
  return <>
    <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {statCards.map(([label, value, icon, detail]) => <div className="card p-5" key={label}>
        <div className="flex justify-between text-sm font-semibold text-muted"><span>{label}</span><span className="text-xl text-brand-500">{icon}</span></div>
        <p className="mt-4 text-3xl font-black text-ink">{typeof value === 'number' ? value.toLocaleString('vi-VN') : value}</p>
        {detail && <p className="mt-1 text-xs text-muted">{detail}</p>}
      </div>)}
    </div>
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="text-xl font-extrabold text-ink">Thống kê hoạt động</h2><p className="mt-1 text-sm text-muted">Theo dõi mức độ sử dụng và nội dung trên hệ thống</p></div>
      <label className="block min-w-44"><span className="label">Khoảng thời gian</span>
        <select className="field" value={periodMonths} onChange={(event) => onPeriodChange(event.target.value)} aria-label="Khoảng thời gian thống kê">
          <option value="6">6 tháng gần nhất</option>
          <option value="12">12 tháng gần nhất</option>
          <option value="24">24 tháng gần nhất</option>
        </select>
      </label>
    </div>
    <div className="mb-10 grid gap-5 xl:grid-cols-2">
      <ActivityLineChart
        data={data.charts.monthlyActivity}
        series={[
          { key: 'users', label: 'Người dùng mới', color: '#2563eb' },
          { key: 'documents', label: 'Tài liệu đăng mới', color: '#8b5cf6' }
        ]}
      />
      <MonthlyDownloadChart data={data.charts.monthlyActivity} />
      <DistributionPieChart
        title="Trạng thái tài liệu"
        description="Tỷ lệ tài liệu theo trạng thái duyệt"
        entries={getStatusChartEntries(data.charts.documentStatuses)}
      />
      <DistributionPieChart
        title="Cơ cấu tài khoản"
        description="Phân bố người dùng và quản trị viên"
        entries={getRoleChartEntries(data.charts.userRoles)}
      />
      <SubjectBarChart entries={data.charts.topSubjects} />
    </div>
    <div className="grid gap-6 lg:grid-cols-2">
      <section><h2 className="mb-4 text-lg font-extrabold">Tài liệu phổ biến</h2><DocumentGrid documents={data.popularDocuments} /></section>
      <section><h2 className="mb-4 text-lg font-extrabold">Tài liệu mới nhất</h2><DocumentGrid documents={data.latestDocuments} /></section>
    </div>
  </>;
}

function CategoryManager({ categories, reload, setError, setMessage }) {
  const [formError, setFormError] = useState('');
  async function submit(event) {
    event.preventDefault(); setFormError(''); setError('');
    const form = event.currentTarget;
    try {
      await api.post('/categories', Object.fromEntries(new FormData(form)));
      form.reset(); setMessage('Đã thêm danh mục.'); reload();
    } catch (err) { setFormError(getErrorMessage(err)); }
  }
  async function remove(id) {
    if (!window.confirm('Xóa danh mục?')) return;
    try { await api.delete(`/categories/${id}`); setMessage('Đã xóa danh mục.'); reload(); }
    catch (err) { setError(getErrorMessage(err)); }
  }
  return <div className="grid items-start gap-6 lg:grid-cols-[340px_1fr]">
    <form className="card space-y-4 p-5" onSubmit={submit}><h2 className="font-extrabold">Thêm danh mục</h2>{formError && <p className="notice-error">{formError}</p>}
      <label className="block"><span className="label">Tên</span><input className="field" name="name" required /></label>
      <label className="block"><span className="label">Nhóm danh mục</span><select className="field" name="type"><option value="faculty">Khoa</option><option value="major">Ngành học</option><option value="subject">Môn học</option><option value="documentType">Loại tài liệu</option></select></label>
      <label className="block"><span className="label">Mô tả</span><input className="field" name="description" /></label><button className="button-primary">Thêm danh mục</button>
    </form>
    <div className="card divide-y divide-slate-100 p-5">{categories.map((category) => <div key={category._id} className="flex items-center justify-between gap-3 py-3 first:pt-0"><div><strong className="text-sm">{category.name}</strong><p className="mt-1 text-xs text-muted">{category.type}</p></div><button onClick={() => remove(category._id)} className="text-sm font-bold text-rose-600">Xóa</button></div>)}{!categories.length && <Empty text="Chưa có danh mục." />}</div>
  </div>;
}

function Empty({ text }) {
  return <div className="rounded-2xl border border-dashed border-blue-200 bg-white py-12 text-center text-sm text-muted">{text}</div>;
}
