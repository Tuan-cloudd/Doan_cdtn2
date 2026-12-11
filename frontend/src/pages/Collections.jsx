import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getErrorMessage } from '../services/api.js';

export default function Collections() {
  const [collections, setCollections] = useState([]);
  const [history, setHistory] = useState([]);
  const [collectionsLoading, setCollectionsLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [collectionsError, setCollectionsError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [editName, setEditName] = useState('');
  const [busyId, setBusyId] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/features/collections')
      .then(({ data }) => { if (active) setCollections(data.collections || []); })
      .catch((err) => { if (active) setCollectionsError(getErrorMessage(err)); })
      .finally(() => { if (active) setCollectionsLoading(false); });
    api.get('/features/history/downloads')
      .then(({ data }) => { if (active) setHistory(data.documents || []); })
      .catch((err) => { if (active) setHistoryError(getErrorMessage(err)); })
      .finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, []);

  async function createCollection(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setCreating(true);
    setError('');
    setMessage('');
    try {
      const { data } = await api.post('/features/collections', Object.fromEntries(new FormData(form)));
      setCollections((items) => [data.collection, ...items]);
      setMessage('Đã tạo bộ sưu tập.');
      form.reset();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setCreating(false);
    }
  }

  async function renameCollection(event, collection) {
    event.preventDefault();
    setBusyId(collection._id);
    setError('');
    setMessage('');
    try {
      const { data } = await api.put(`/features/collections/${collection._id}`, { name: editName });
      setCollections((items) => items.map((item) => item._id === collection._id ? data.collection : item));
      setEditingId('');
      setMessage('Đã đổi tên bộ sưu tập.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId('');
    }
  }

  async function removeCollection(collection) {
    if (!window.confirm(`Xóa bộ sưu tập "${collection.name}"? Tài liệu gốc sẽ không bị xóa.`)) return;
    setBusyId(collection._id);
    setError('');
    setMessage('');
    try {
      await api.delete(`/features/collections/${collection._id}`);
      setCollections((items) => items.filter((item) => item._id !== collection._id));
      setMessage('Đã xóa bộ sưu tập.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="page-wrap py-12">
      <Link to="/profile" className="mb-6 inline-flex text-sm font-semibold text-muted hover:text-brand-600">← Quay lại trang cá nhân</Link>
      <div className="mb-8">
        <p className="mb-2 text-xs font-bold uppercase tracking-[.15em] text-brand-600">Không gian học tập</p>
        <h1 className="section-title">Bộ sưu tập & lịch sử</h1>
      </div>
      {error && <p className="notice-error mb-4" role="alert">{error}</p>}
      {message && <p className="notice-success mb-4" role="status">{message}</p>}
      <div className="grid items-start gap-6 lg:grid-cols-[360px_1fr]">
        <div className="space-y-6">
          <form onSubmit={createCollection} className="card space-y-4 p-5">
            <h2 className="font-extrabold">Tạo bộ sưu tập mới</h2>
            <input className="field" name="name" required maxLength="100" placeholder="Tên bộ sưu tập" />
            <textarea className="field min-h-20" name="description" maxLength="500" placeholder="Mô tả ngắn" />
            <button type="submit" className="button-primary w-full" disabled={creating}>{creating ? 'Đang tạo…' : 'Tạo bộ sưu tập'}</button>
          </form>
          <section className="card p-5">
            <h2 className="mb-3 font-extrabold">Danh sách bộ sưu tập</h2>
            {collectionsLoading ? (
              <p className="py-8 text-center text-sm text-muted">Đang tải bộ sưu tập…</p>
            ) : collectionsError ? (
              <p className="notice-error" role="alert">{collectionsError}</p>
            ) : collections.length ? (
              <div className="space-y-3">
                {collections.map((collection) => (
                  <article key={collection._id} className="rounded-xl border border-slate-100 p-3">
                    {editingId === collection._id ? (
                      <form onSubmit={(event) => renameCollection(event, collection)} className="space-y-2">
                        <input
                          className="field !py-2"
                          aria-label="Tên bộ sưu tập mới"
                          value={editName}
                          onChange={(event) => setEditName(event.target.value)}
                          required
                          maxLength="100"
                          autoFocus
                        />
                        <div className="flex justify-end gap-2">
                          <button type="button" className="button-secondary !px-3 !py-2 text-xs" onClick={() => setEditingId('')}>Hủy</button>
                          <button type="submit" className="button-primary !px-3 !py-2 text-xs" disabled={busyId === collection._id}>
                            {busyId === collection._id ? 'Đang lưu…' : 'Lưu'}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <Link to={`/collections/${collection._id}`} className="block rounded-lg hover:text-brand-600">
                          <strong className="block text-sm">{collection.name}</strong>
                          <span className="mt-1 block text-xs text-muted">{collection.documents?.length || 0} tài liệu</span>
                          {collection.description && <span className="mt-2 line-clamp-2 block text-xs text-muted">{collection.description}</span>}
                        </Link>
                        <div className="mt-3 flex justify-end gap-3 border-t border-slate-100 pt-2">
                          <button
                            type="button"
                            className="text-xs font-bold text-brand-600 hover:underline"
                            onClick={() => { setEditingId(collection._id); setEditName(collection.name); setError(''); }}
                          >
                            Đổi tên
                          </button>
                          <button
                            type="button"
                            className="text-xs font-bold text-rose-600 hover:underline disabled:opacity-50"
                            disabled={busyId === collection._id}
                            onClick={() => removeCollection(collection)}
                          >
                            Xóa
                          </button>
                        </div>
                      </>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-sm text-muted">
                <p>Bạn chưa có bộ sưu tập nào.</p>
                <p className="mt-2">Tạo danh sách rồi thêm tài liệu từ trang Khám phá.</p>
              </div>
            )}
          </section>
        </div>
        <section className="card p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="mb-1 text-xs font-bold uppercase tracking-wide text-brand-600">Gần đây</p>
              <h2 className="text-lg font-extrabold">Lịch sử tải xuống</h2>
            </div>
            <Link to="/profile" className="text-sm font-semibold text-muted hover:text-brand-600">← Quay lại</Link>
          </div>
          {historyLoading ? (
            <p className="py-12 text-center text-sm text-muted">Đang tải lịch sử…</p>
          ) : historyError ? (
            <p className="notice-error" role="alert">{historyError}</p>
          ) : history.length ? (
            <div className="divide-y divide-slate-100">
              {history.map((document) => (
                <Link key={document._id} to={`/documents/${document._id}`} className="flex items-center justify-between gap-3 py-4 first:pt-0">
                  <div className="min-w-0">
                    <strong className="block truncate text-ink">{document.title}</strong>
                    <p className="mt-1 text-xs text-muted">{document.subject || document.documentType || 'Tài liệu'} · {document.owner?.name || 'Thành viên'}</p>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-brand-600">Xem →</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="py-12 text-center text-sm text-muted">Bạn chưa tải tài liệu nào.</p>
          )}
        </section>
      </div>
    </div>
  );
}
