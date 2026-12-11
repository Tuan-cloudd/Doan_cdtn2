import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import DocumentGrid from '../components/DocumentGrid.jsx';
import { api, getErrorMessage } from '../services/api.js';
import { getVisiblePages } from '../utils/pagination.js';

const filterLabels = {
  university: 'Trường',
  subject: 'Môn học',
  type: 'Loại tài liệu',
  fileFormat: 'Định dạng',
  owner: 'Người đăng',
  datePreset: 'Ngày đăng'
};

function formatDateForDisplay(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
}

function formatDateToISO(date) {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDisplayDate(value) {
  const match = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(value.trim());
  if (!match) return '';

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1000 || month < 1 || month > 12 || day < 1 || day > 31) return '';

  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return '';
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const dateSegmentRefs = useRef(Array(6).fill(null));
  const selectedDateRanges = useRef(Array(6).fill(null));
  const [categories, setCategories] = useState([]);
  const [universities, setUniversities] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dateError, setDateError] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [queryDraft, setQueryDraft] = useState(searchParams.get('q') || '');
  const [dateFromDraft, setDateFromDraft] = useState(() => formatDateForDisplay(searchParams.get('dateFrom')));
  const [dateToDraft, setDateToDraft] = useState(() => formatDateForDisplay(searchParams.get('dateTo')));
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
    page: searchParams.get('page') || '1',
    limit: searchParams.get('limit') || '10'
  }), [searchParams]);

  useEffect(() => {
    api.get('/categories').then(({ data }) => setCategories(data.categories || [])).catch(() => setCategories([]));
    api.get('/categories/universities').then(({ data }) => setUniversities(data.universities || [])).catch(() => setUniversities([]));
  }, []);

  useEffect(() => {
    setQueryDraft(searchParams.get('q') || '');
  }, [searchParams]);

  useEffect(() => {
    setDateFromDraft(formatDateForDisplay(filters.dateFrom));
    setDateToDraft(formatDateForDisplay(filters.dateTo));
  }, [filters.dateFrom, filters.dateTo]);

  useEffect(() => {
    function handleBackspace(event) {
      if (event.key !== 'Backspace' || dateSegmentRefs.current.includes(event.target)) return;

      const ranges = dateSegmentRefs.current.map((input, index) => {
        if (!input) return null;
        const start = input.selectionStart;
        const end = input.selectionEnd;
        return end > start ? { start, end } : selectedDateRanges.current[index];
      });
      if (!ranges.some(Boolean)) return;

      event.preventDefault();
      const dateParts = [dateFromDraft.split('/'), dateToDraft.split('/')];
      ranges.forEach((range, index) => {
        if (!range) return;
        const parts = dateParts[index < 3 ? 0 : 1];
        const partIndex = index % 3;
        const value = parts[partIndex] || '';
        parts[partIndex] = `${value.slice(0, range.start)}${value.slice(range.end)}`;
        selectedDateRanges.current[index] = null;
      });
      setDateFromDraft(dateParts[0].some(Boolean) ? dateParts[0].join('/') : '');
      setDateToDraft(dateParts[1].some(Boolean) ? dateParts[1].join('/') : '');
    }

    document.addEventListener('keydown', handleBackspace);
    return () => document.removeEventListener('keydown', handleBackspace);
  }, [dateFromDraft, dateToDraft]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (queryDraft.trim()) next.set('q', queryDraft.trim());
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

  function applyDateFilters() {
    const dateFrom = parseDisplayDate(dateFromDraft);
    const dateTo = parseDisplayDate(dateToDraft);
    if (dateFromDraft.trim() && !dateFrom) {
      setDateError('Ngày bắt đầu chưa hợp lệ. Hãy nhập theo định dạng ngày/tháng/năm.');
      return;
    }
    if (dateToDraft.trim() && !dateTo) {
      setDateError('Ngày kết thúc chưa hợp lệ. Hãy nhập theo định dạng ngày/tháng/năm.');
      return;
    }
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setDateError('Ngày bắt đầu không được lớn hơn ngày kết thúc.');
      return;
    }

    const appliedDateFrom = dateFrom || dateTo;
    const appliedDateTo = dateTo || dateFrom;
    const next = new URLSearchParams(searchParams);
    if (appliedDateFrom) next.set('dateFrom', appliedDateFrom);
    else next.delete('dateFrom');
    if (appliedDateTo) next.set('dateTo', appliedDateTo);
    else next.delete('dateTo');
    next.delete('page');
    setDateError('');
    setSearchParams(next);
    setFiltersOpen(false);
  }

  function clearFilterSelections() {
    const next = new URLSearchParams(searchParams);
    ['university', 'subject', 'type', 'fileFormat', 'owner', 'datePreset', 'dateFrom', 'dateTo', 'page']
      .forEach((key) => next.delete(key));
    setDateFromDraft('');
    setDateToDraft('');
    setDateError('');
    setSearchParams(next);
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
            maxLength={120}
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
          <DateFilterField label="Từ ngày" value={dateFromDraft} onChange={setDateFromDraft} segmentRefs={dateSegmentRefs} selectedRanges={selectedDateRanges} startIndex={0} />
          <DateFilterField label="Đến ngày" value={dateToDraft} onChange={setDateToDraft} segmentRefs={dateSegmentRefs} selectedRanges={selectedDateRanges} startIndex={3} />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <button type="button" className="button-secondary !px-4 !py-2" onClick={clearFilterSelections}>Xóa lựa chọn</button>
            <button type="button" className="button-primary !px-4 !py-2" onClick={applyDateFilters}>Áp dụng</button>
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
      <DocumentGrid documents={documents} loading={loading} showCollectionAction />
      {pagination.total > 0 && (
        <div className="mt-8 flex flex-col gap-3 border-t border-slate-200 py-5 md:flex-row md:items-center md:justify-between">
          <nav aria-label="Phân trang" className="flex max-w-full items-center gap-1 overflow-x-auto">
            <button
              type="button"
              className="grid h-10 min-w-10 shrink-0 place-items-center rounded-lg border border-slate-200 bg-slate-100 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Trang đầu"
              disabled={pagination.page <= 1}
              onClick={() => update('page', '1')}
            >
              «
            </button>
            {getVisiblePages(pagination.page, pagination.pages).map((page) => (
              typeof page === 'number' ? (
                <button
                  type="button"
                  key={page}
                  className={`grid h-10 min-w-10 shrink-0 place-items-center rounded-lg border px-3 text-sm font-semibold ${
                    page === pagination.page
                      ? 'border-slate-300 bg-slate-300 text-slate-900'
                      : 'border-transparent bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                  aria-current={page === pagination.page ? 'page' : undefined}
                  onClick={() => update('page', String(page))}
                >
                  {page}
                </button>
              ) : (
                <span key={page} className="shrink-0 px-1 text-muted" aria-hidden="true">…</span>
              )
            ))}
            <button
              type="button"
              className="grid h-10 min-w-10 shrink-0 place-items-center rounded-lg border border-slate-200 bg-slate-100 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Trang cuối"
              disabled={pagination.page >= pagination.pages}
              onClick={() => update('page', String(pagination.pages))}
            >
              »
            </button>
          </nav>
          <label className="flex shrink-0 items-center justify-end gap-1.5 text-xs text-muted md:ml-4">
            <span>Hiển thị</span>
            <select
              className="field !w-[76px] !py-1 !px-2 text-xs"
              aria-label="Số tài liệu mỗi trang"
              value={filters.limit}
              onChange={(event) => update('limit', event.target.value)}
            >
              <option value="10">10</option>
              <option value="100">100</option>
              <option value="1000">1000</option>
            </select>
            <span>/ trang</span>
          </label>
        </div>
      )}
    </div>
  );
}

function DateFilterField({ label, value, onChange, segmentRefs, selectedRanges, startIndex }) {
  const dateValue = parseDisplayDate(value);
  const [day = '', month = '', year = ''] = value.split('/');
  const parts = [day, month, year];
  const limits = [2, 2, 4];
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const initialDate = dateValue ? new Date(`${dateValue}T00:00:00`) : new Date();
    return new Date(initialDate.getFullYear(), initialDate.getMonth(), 1);
  });
  const calendarRef = useRef(null);
  const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const formattedMonthLabel = new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' }).format(visibleMonth);
  const monthLabel = `${formattedMonthLabel.charAt(0).toLocaleUpperCase('vi-VN')}${formattedMonthLabel.slice(1)}`;
  const firstWeekday = (new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1).getDay() + 6) % 7;
  const calendarDays = Array.from(
    { length: 42 },
    (_, index) => new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), index - firstWeekday + 1)
  );
  const todayValue = formatDateToISO(new Date());

  useEffect(() => {
    if (!calendarOpen) return undefined;
    function handleOutsideClick(event) {
      if (!calendarRef.current?.contains(event.target)) setCalendarOpen(false);
    }
    function handleEscape(event) {
      if (event.key === 'Escape') setCalendarOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [calendarOpen]);

  function isValidPart(index, digits) {
    if (digits.length !== 2) return true;
    const number = Number(digits);
    if (index === 0) return number >= 1 && number <= 31;
    if (index === 1) return number >= 1 && number <= 12;
    return true;
  }

  function focusPart(index) {
    segmentRefs.current[startIndex + index]?.focus();
  }

  function updatePart(index, inputValue, moveForward = true) {
    const digits = inputValue.replace(/\D/g, '').slice(0, limits[index]);
    const number = Number(digits);
    if (!isValidPart(index, digits)) return;

    selectedRanges.current[startIndex + index] = null;
    const nextParts = [...parts];
    nextParts[index] = digits;
    onChange(nextParts.some(Boolean) ? nextParts.join('/') : '');

    const shouldAdvance = index === 0
      ? digits.length === 2 || (digits.length === 1 && number >= 4)
      : index === 1 && (digits.length === 2 || (digits.length === 1 && number >= 2));
    if (moveForward && shouldAdvance) focusPart(index + 1);
  }

  function rememberSelection(event, index) {
    const { selectionStart, selectionEnd } = event.currentTarget;
    selectedRanges.current[startIndex + index] = selectionEnd > selectionStart
      ? { start: selectionStart, end: selectionEnd }
      : null;
  }

  function toggleCalendar() {
    if (calendarOpen) {
      setCalendarOpen(false);
      return;
    }
    const selectedDate = dateValue ? new Date(`${dateValue}T00:00:00`) : new Date();
    setVisibleMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
    setCalendarOpen(true);
  }

  function chooseCalendarDate(date) {
    onChange(formatDateForDisplay(formatDateToISO(date)));
    setCalendarOpen(false);
  }

  function handlePaste(event, index) {
    const pastedDigits = event.clipboardData.getData('text').replace(/\D/g, '');
    const input = event.currentTarget;
    const candidate = `${input.value.slice(0, input.selectionStart)}${pastedDigits}${input.value.slice(input.selectionEnd)}`
      .replace(/\D/g, '').slice(0, limits[index]);
    if (!pastedDigits || !isValidPart(index, candidate)) event.preventDefault();
  }

  function handleKeyDown(event, index) {
    if (event.key === 'Tab') {
      event.preventDefault();
      const direction = event.shiftKey ? -1 : 1;
      const nextIndex = (startIndex + index + direction + 6) % 6;
      segmentRefs.current[nextIndex]?.focus();
      return;
    }

    if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.length === 1 && !/^\d$/.test(event.key) && event.key !== '/') {
      event.preventDefault();
      return;
    }

    if (/^\d$/.test(event.key)) {
      const input = event.currentTarget;
      const candidate = `${input.value.slice(0, input.selectionStart)}${event.key}${input.value.slice(input.selectionEnd)}`
        .slice(0, limits[index]);
      if (!isValidPart(index, candidate)) {
        event.preventDefault();
        return;
      }
    }

    if (
      index < 2
      && (event.key === '/' || (event.key === 'ArrowRight' && event.currentTarget.selectionStart === event.currentTarget.value.length))
    ) {
      event.preventDefault();
      focusPart(index + 1);
    } else if (
      event.key === 'ArrowLeft'
      && index > 0
      && event.currentTarget.selectionStart === 0
      && event.currentTarget.selectionEnd === 0
    ) {
      event.preventDefault();
      focusPart(index - 1);
    } else if (
      event.key === 'Backspace'
      && index > 0
      && event.currentTarget.selectionStart === 0
      && event.currentTarget.selectionEnd === 0
    ) {
      event.preventDefault();
      if (parts[index - 1]) updatePart(index - 1, parts[index - 1].slice(0, -1), false);
      focusPart(index - 1);
    }
  }

  return (
    <label className="block">
      <span className="label">{label}</span>
      <span className="relative block" ref={calendarRef} lang="vi">
        <span className="field date-field-group flex items-center pr-12" role="group" aria-label={label}>
          {parts.map((part, index) => (
            <span className="flex items-center" key={index}>
              {index > 0 && <span aria-hidden="true" className="px-0.5">/</span>}
              <input
                ref={(element) => { segmentRefs.current[startIndex + index] = element; }}
                type="text"
                inputMode="numeric"
                maxLength={limits[index]}
                aria-label={`${label} - ${['ngày', 'tháng', 'năm'][index]}`}
                className={`${index === 2 ? 'w-12' : 'w-8'} border-0 bg-transparent p-0 text-center text-ink outline-none focus:ring-0`}
                placeholder={['dd', 'mm', 'yyyy'][index]}
                value={part}
                onChange={(event) => updatePart(index, event.target.value)}
                onPaste={(event) => handlePaste(event, index)}
                onKeyDown={(event) => handleKeyDown(event, index)}
                onSelect={(event) => rememberSelection(event, index)}
                onBlur={(event) => rememberSelection(event, index)}
                onFocus={() => { selectedRanges.current[startIndex + index] = null; }}
              />
            </span>
          ))}
        </span>
        <button
          type="button"
          aria-label={`Mở lịch ${label.toLowerCase()}`}
          aria-expanded={calendarOpen}
          aria-haspopup="dialog"
          className="absolute right-1 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-ink hover:bg-slate-50"
          onClick={toggleCalendar}
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M16 3v4M8 3v4M3 10h18" />
          </svg>
        </button>
        {calendarOpen && (
          <div
            role="dialog"
            aria-label={`Lịch ${label.toLowerCase()}`}
            className="absolute right-0 top-full z-40 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-3 shadow-xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="font-semibold text-ink">{monthLabel}</span>
              <span className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Tháng trước"
                  className="rounded-md px-2 py-1 text-lg text-ink hover:bg-slate-100"
                  onClick={() => setVisibleMonth(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1))}
                >
                  <span aria-hidden="true">‹</span>
                </button>
                <button
                  type="button"
                  aria-label="Tháng sau"
                  className="rounded-md px-2 py-1 text-lg text-ink hover:bg-slate-100"
                  onClick={() => setVisibleMonth(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1))}
                >
                  <span aria-hidden="true">›</span>
                </button>
              </span>
            </div>
            <div className="grid grid-cols-7 text-center text-xs font-semibold text-muted">
              {weekdays.map((weekday) => <span className="py-2" key={weekday}>{weekday}</span>)}
            </div>
            <div className="grid grid-cols-7 text-center text-sm">
              {calendarDays.map((date) => {
                const dateValueForCell = formatDateToISO(date);
                const isCurrentMonth = date.getMonth() === visibleMonth.getMonth();
                const isSelected = dateValueForCell === dateValue;
                const isToday = dateValueForCell === todayValue;
                return (
                  <button
                    type="button"
                    key={dateValueForCell}
                    aria-label={date.toLocaleDateString('vi-VN', { day: 'numeric', month: 'long', year: 'numeric' })}
                    aria-pressed={isSelected}
                    className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full ${
                      isSelected ? 'bg-brand-600 font-semibold text-white'
                        : isToday ? 'border border-brand-600 font-semibold text-brand-700'
                          : isCurrentMonth ? 'text-ink hover:bg-brand-50' : 'text-slate-400 hover:bg-slate-50'
                    }`}
                    onClick={() => chooseCalendarDate(date)}
                  >
                    {date.getDate()}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-sm">
              <button
                type="button"
                className="font-medium text-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!value}
                onClick={() => { onChange(''); setCalendarOpen(false); }}
              >
                Xóa ngày
              </button>
              <button
                type="button"
                className="font-semibold text-brand-700 hover:text-brand-800"
                onClick={() => chooseCalendarDate(new Date())}
              >
                Hôm nay
              </button>
            </div>
          </div>
        )}
      </span>
    </label>
  );
}
