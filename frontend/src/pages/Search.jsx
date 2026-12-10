import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import DocumentGrid from '../components/DocumentGrid.jsx';
import { api, getErrorMessage } from '../services/api.js';

const filterLabels = {
  university: 'Trường',
  subject: 'Môn học',
  type: 'Loại tài liệu',
  fileFormat: 'Định dạng',
  owner: 'Người đăng',
  datePreset: 'Ngày đăng'
};

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [universities, setUniversities] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dateError, setDateError] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [queryDraft, setQueryDraft] = useState(searchParams.get('q') || '');
  const [debouncedParams, setDebouncedParams] = useState(searchParams.toString());

  const filters = useMemo(() => ({
    q: searchParams.get('q') || '',
    university: searchParams.get('university') || '',
    subject: searchParams.get('subject') || '',
    type: searchParams.get('type') || '',
    fileFormat: searchParams.get('fileFormat') || '',
    owner: searchParams.get('owner') || '',
    datePreset: searchParams.get('datePreset') || '',
    dateFrom: searchParams.get('dateFrom') || '',
    dateTo: searchParams.get('dateTo') || '',
    sort: searchParams.get('sort') || 'newest',
    page: searchParams.get('page') || '1'
  }), [searchParams]);

  useEffect(() => {
    api.get('/categories').then(({ data }) => setCategories(data.categories || [])).catch(() => setCategories([]));
    api.get('/categories/universities').then(({ data }) => setUniversities(data.universities || [])).catch(() => setUniversities([]));
  }, []);

  useEffect(() => {
    setQueryDraft(searchParams.get('q') || '');
  }, [searchParams]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (queryDraft) next.set('q', queryDraft);
      else next.delete('q');
      next.delete('page');
      setSearchParams(next);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [queryDraft]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedParams(searchParams.toString()), 300);
    return () => window.clearTimeout(timer);
  }, [searchParams]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const params = Object.fromEntries(
      [...new URLSearchParams(debouncedParams).entries()].filter(([, value]) => value)
    );
    api.get('/documents', { params, signal: controller.signal })
      .then(({ data }) => {
        setDocuments(data.documents || []);
        setPagination(data.pagination || { page: 1, pages: 1, total: 0 });
      })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setError(getErrorMessage(err));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [debouncedParams]);

  function update(key, value) {
    if (key === 'dateFrom' || key === 'dateTo') {
      const from = key === 'dateFrom' ? value : searchParams.get('dateFrom') || '';
      const to = key === 'dateTo' ? value : searchParams.get('dateTo') || '';
      if (from && to && from > to) {
        setDateError('Ngày bắt đầu không được lớn hơn ngày kết thúc.');
        return;
      }
      setDateError('');
    }
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  }

  function clearAll() {
    setQueryDraft('');
    setDateError('');
    setSearchParams(new URLSearchParams());
  }

  const types = (type) => categories.filter((category) => category.type === type);
  const activeFilters = Object.entries(filterLabels)
    .map(([key, label]) => [key, label, searchParams.get(key)])
    .filter(([, , value]) => value);

  return (
    <div className="page-wrap py-12">
      <div className="mb-8">
        <p className="mb-2 text-xs font-bold uppercase tracking-[.15em] text-brand-600">Tìm trong thư viện</p>
        <h1 className="section-title">Khám phá tài liệu</h1>
      </div>
      <div className="relative mb-7">
        <div className="flex items-center gap-3">
          <input
            aria-label="Từ khóa"
            className="field flex-1"
            placeholder="Tên tài liệu, tệp, người đăng..."
            value={queryDraft}
            onChange={(event) => setQueryDraft(event.target.value)}
          />
          <button
            type="button"
            className={`relative grid h-[46px] w-[46px] shrink-0 place-items-center rounded-xl border transition ${
              filtersOpen
                ? 'border-brand-500 bg-brand-50 text-brand-700'
                : 'border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700'
            }`}
            aria-label="Mở bộ lọc"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 5h16M7 12h10M10 19h4" />
            </svg>
            {activeFilters.length > 0 && (
              <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                {activeFilters.length}
              </span>
            )}
          </button>
        </div>

        {filtersOpen && (
        <div className="absolute right-0 z-40 mt-2 w-full rounded-2xl border border-slate-200 bg-white p-4 shadow-lg md:w-[720px]">
          {dateError && <p className="notice-error mb-3">{dateError}</p>}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <select className="field text-sm" aria-label="Trường đại học" value={filters.university} onChange={(event) => update('university', event.target.value)}>
            <option value="">Tất cả trường</option>
            {universities.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
          {[
            ['subject', 'Tất cả môn học', 'subject'],
            ['type', 'Tất cả loại', 'documentType']
          ].map(([key, label, type]) => (
            <select key={key} className="field text-sm" aria-label={label} value={filters[key]} onChange={(event) => update(key, event.target.value)}>
              <option value="">{label}</option>
              {types(type).map((category) => <option value={category.name} key={category._id}>{category.name}</option>)}
            </select>
          ))}
          <select className="field text-sm" aria-label="Định dạng file" value={filters.fileFormat} onChange={(event) => update('fileFormat', event.target.value)}>
            <option value="">Tất cả định dạng</option>
            <option value="pdf">PDF</option>
            <option value="word">Word</option>
            <option value="powerpoint">PowerPoint</option>
            <option value="excel">Excel</option>
          </select>
          <input className="field" aria-label="Người đăng" placeholder="Tên người đăng" value={filters.owner} onChange={(event) => update('owner', event.target.value)} />
          <select className="field text-sm" aria-label="Ngày đăng" value={filters.datePreset} onChange={(event) => update('datePreset', event.target.value)}>
            <option value="">Mọi ngày</option>
            <option value="today">Hôm nay</option>
            <option value="yesterday">Hôm qua</option>
            <option value="week">Tuần này</option>
            <option value="month">Tháng này</option>
            <option value="7days">7 ngày gần nhất</option>
            <option value="30days">30 ngày gần nhất</option>
          </select>
          <label className="block"><span className="label">Từ ngày</span><input className="field" type="date" value={filters.dateFrom} onChange={(event) => update('dateFrom', event.target.value)} /></label>
          <label className="block"><span className="label">Đến ngày</span><input className="field" type="date" value={filters.dateTo} onChange={(event) => update('dateTo', event.target.value)} /></label>
          </div>
          <div className="mt-4 flex justify-end">
            <button type="button" className="button-primary !px-4 !py-2" onClick={() => setFiltersOpen(false)}>Áp dụng</button>
          </div>
        </div>
        )}
        {(activeFilters.length > 0 || queryDraft) && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {activeFilters.map(([key, label, value]) => (
              <button type="button" key={key} className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700" onClick={() => update(key, '')}>
                {label}: {value} ×
              </button>
            ))}
            <button type="button" className="text-xs font-bold text-muted underline" onClick={clearAll}>Xóa tất cả bộ lọc</button>
          </div>
        )}
      </div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{pagination.total} tài liệu được tìm thấy</p>
        <select className="field !w-auto !py-2 text-sm" aria-label="Sắp xếp" value={filters.sort} onChange={(event) => update('sort', event.target.value)}>
          <option value="newest">Mới nhất</option>
          <option value="popular">Tải nhiều</option>
          <option value="rated">Đánh giá cao</option>
        </select>
      </div>
      {error && <div className="notice-error mb-4">{error}</div>}
      <DocumentGrid documents={documents} loading={loading} />
      {pagination.pages > 1 && (
        <div className="mt-8 flex justify-center gap-3">
          <button className="button-secondary" disabled={pagination.page <= 1} onClick={() => update('page', String(pagination.page - 1))}>← Trước</button>
          <span className="self-center text-sm text-muted">Trang {pagination.page} / {pagination.pages}</span>
          <button className="button-secondary" disabled={pagination.page >= pagination.pages} onClick={() => update('page', String(pagination.page + 1))}>Tiếp →</button>
        </div>
      )}
    </div>
  );
}
