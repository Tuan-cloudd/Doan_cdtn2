import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { api, getErrorMessage } from '../services/api.js';
import DocumentGrid from '../components/DocumentGrid.jsx';

function formatFileSize(size) {
  const bytes = Number(size);
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function Home() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [featuredSort, setFeaturedSort] = useState('popular');
  const [featuredDocuments, setFeaturedDocuments] = useState({ popular: [], rated: [] });
  const [featuredLoading, setFeaturedLoading] = useState(true);
  const [featuredError, setFeaturedError] = useState('');
  useEffect(() => {
    api.get('/documents', { params: { limit: 6 } })
      .then(({ data }) => {
        if (!Array.isArray(data.documents)) {
          setError('Máy chủ trả về danh sách tài liệu không hợp lệ.');
          return;
        }
        setDocuments(data.documents);
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    Promise.all([
      api.get('/documents', { params: { limit: 3, sort: 'popular' } }),
      api.get('/documents', { params: { limit: 3, sort: 'rated' } })
    ])
      .then(([popularResult, ratedResult]) => {
        setFeaturedDocuments({
          popular: popularResult.data.documents || [],
          rated: ratedResult.data.documents || []
        });
      })
      .catch((err) => setFeaturedError(getErrorMessage(err)))
      .finally(() => setFeaturedLoading(false));
  }, []);
  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-[#eff6ff] via-[#f8fbff] to-[#edf5ff]">
        <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-32 h-[430px] w-[430px] rounded-full border-[70px] border-white/40" />
        <div className="page-wrap relative grid min-h-[400px] items-center gap-8 py-10 sm:py-12 md:grid-cols-[1.05fr_.95fr]">
          <div className="max-w-[620px]">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/85 px-3 py-1.5 text-[11px] font-bold text-brand-700 shadow-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-400" /> CỘNG ĐỒNG HỌC TẬP MỞ
            </div>
            <h1 className="text-[clamp(2rem,4vw,3.2rem)] font-black leading-[1.1] tracking-[-.045em] text-ink">
              Học tốt hơn<br />cùng <span className="text-brand-600">tri thức</span><br />được sẻ chia.
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-6 text-muted sm:text-base">Khám phá giáo trình, bài giảng và đề thi chất lượng do cộng đồng sinh viên đóng góp.</p>
            <form action="/search" className="mt-6 flex max-w-[570px] gap-1.5 rounded-2xl border border-blue-100 bg-white p-2 shadow-card transition focus-within:border-blue-200 focus-within:ring-4 focus-within:ring-blue-100/70" onSubmit={(event) => { event.preventDefault(); const query = String(new FormData(event.currentTarget).get('q') || '').trim(); window.location.href = query ? `/search?q=${encodeURIComponent(query)}` : '/search'; }}>
              <span aria-hidden="true" className="grid w-10 shrink-0 place-items-center text-xl text-brand-500">⌕</span>
              <input aria-label="Tìm tài liệu, môn học hoặc từ khóa" name="q" maxLength={120} className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-slate-400 sm:text-base" placeholder="Tìm tài liệu, môn học, từ khóa…" />
              <button className="button-primary min-h-11 shrink-0 !rounded-xl !px-3.5 sm:!px-5">Tìm kiếm</button>
            </form>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
              <span className="mr-1">Gợi ý:</span>
              {['Cơ sở dữ liệu', 'Lập trình Web', 'Đề thi'].map((term) => <Link key={term} to={`/search?q=${encodeURIComponent(term)}`} className="rounded-full border border-blue-100 bg-white/75 px-3 py-1.5 font-semibold text-brand-700 transition hover:border-blue-200 hover:bg-white">{term}</Link>)}
            </div>
            <div className="mt-3 flex flex-wrap gap-2 md:hidden">
              <Link to="/search?sort=popular" className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-blue-100 bg-white/75 px-3 text-xs font-bold text-brand-700 transition hover:bg-white">↓ Tải nhiều</Link>
              <Link to="/search?sort=rated" className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-blue-100 bg-white/75 px-3 text-xs font-bold text-brand-700 transition hover:bg-white">★ Đánh giá cao</Link>
            </div>
          </div>
          <div className="relative hidden min-h-[290px] items-center justify-center md:flex" aria-label="Tài liệu nổi bật">
            <div className="absolute h-[250px] w-[250px] rounded-full bg-blue-200/25 blur-2xl" />
            <div className="relative w-[300px] max-w-full rounded-3xl border border-white bg-white p-4 shadow-[0_20px_48px_rgba(47,93,160,.12)]">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-[13px] font-bold text-ink">Tài liệu nổi bật</span>
                <Link to={`/search?sort=${featuredSort}`} className="text-[11px] font-bold text-brand-600 hover:underline">Xem danh sách →</Link>
              </div>
              <div className="mt-3 flex rounded-xl bg-slate-50 p-1" role="group" aria-label="Tiêu chí tài liệu nổi bật">
                {[
                  ['popular', '↓ Tải nhiều'],
                  ['rated', '★ Đánh giá cao']
                ].map(([sort, label]) => (
                  <button
                    key={sort}
                    type="button"
                    aria-pressed={featuredSort === sort}
                    onClick={() => setFeaturedSort(sort)}
                    className={`min-h-8 flex-1 rounded-lg px-2 text-[10px] font-bold transition ${featuredSort === sort ? 'bg-white text-brand-700 shadow-sm' : 'text-muted hover:text-ink'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="mt-3 space-y-2">
                {featuredLoading && Array.from({ length: 3 }, (_, index) => (
                  <div key={index} className="flex animate-pulse items-center gap-2.5 rounded-xl bg-slate-50 p-2.5">
                    <span className="h-9 w-9 rounded-lg bg-slate-200" />
                    <span className="min-w-0 flex-1"><span className="block h-3 w-4/5 rounded bg-slate-200" /><span className="mt-2 block h-2.5 w-2/3 rounded bg-slate-100" /></span>
                  </div>
                ))}
                {!featuredLoading && featuredDocuments[featuredSort].map((document, index) => (
                  <Link
                    key={document._id}
                    to={`/documents/${document._id}`}
                    title={document.title}
                    className="flex min-w-0 items-center gap-2.5 rounded-xl bg-slate-50 p-2.5 transition-colors hover:bg-brand-50 focus-visible:outline-brand-500"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-100 text-xs font-extrabold text-brand-700">#{index + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-bold text-ink">{document.title}</span>
                      <span className="mt-0.5 block truncate text-[10px] text-muted">
                        {[document.documentType, formatFileSize(document.size)].filter(Boolean).join(' · ') || 'Tài liệu học tập'}
                      </span>
                    </span>
                    <span className="shrink-0 text-[10px] font-semibold text-brand-700">
                      {featuredSort === 'popular'
                        ? `↓ ${Number(document.downloads || 0).toLocaleString('vi-VN')} lượt`
                        : `★ ${Number(document.averageRating || 0).toFixed(1)} (${Number(document.ratingCount || 0)})`}
                    </span>
                  </Link>
                ))}
                {!featuredLoading && !featuredDocuments[featuredSort].length && (
                  <div className="rounded-xl bg-slate-50 px-3 py-4 text-center text-xs text-muted">
                    <p>{featuredError ? 'Chưa tải được danh sách tài liệu.' : 'Chưa có tài liệu phù hợp với tiêu chí này.'}</p>
                    <Link to={`/search?sort=${featuredSort}`} className="mt-2 inline-block font-bold text-brand-600 hover:underline">Mở danh sách →</Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="page-wrap py-12 sm:py-16">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-7">
          <div><p className="mb-2 text-xs font-bold uppercase tracking-[.15em] text-brand-600">Thư viện cộng đồng</p><h2 className="section-title">Tài liệu mới nhất</h2></div>
          <Link to="/search" className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-bold text-brand-600 transition hover:bg-brand-50 hover:text-brand-700">Khám phá tất cả <span aria-hidden="true">→</span></Link>
        </div>
        {error && <p className="notice-error mb-5">{error}</p>}
        <DocumentGrid documents={documents} loading={loading} showCollectionAction />
      </section>
      <section className="page-wrap pb-12 sm:pb-16">
        <div className="flex flex-col items-start justify-between gap-5 rounded-3xl bg-gradient-to-br from-ink to-[#1e4fa8] px-6 py-8 text-white sm:flex-row sm:items-center sm:px-10 sm:py-9">
          <div><p className="text-sm font-semibold text-blue-200">Bạn có tài liệu hữu ích?</p><h2 className="mt-2 text-xl font-extrabold sm:text-2xl">Chia sẻ để cùng tiến bộ.</h2></div>
          <Link className="inline-flex min-h-11 items-center rounded-xl bg-white px-5 py-3 text-sm font-bold text-ink transition hover:bg-blue-50" to="/upload">Đăng tải tài liệu <span aria-hidden="true" className="ml-2">→</span></Link>
        </div>
      </section>
    </>
  );
}
