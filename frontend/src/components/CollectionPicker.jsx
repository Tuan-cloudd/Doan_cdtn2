import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api, getErrorMessage } from '../services/api.js';

export default function CollectionPicker({ documentId }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const [busyCollectionId, setBusyCollectionId] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!open || !user) return undefined;
    let active = true;
    setLoading(true);
    setLoadError('');
    api.get('/features/collections')
      .then(({ data }) => {
        if (active) setCollections(data.collections || []);
      })
      .catch((error) => {
        if (active) setLoadError(getErrorMessage(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [open, reloadKey, user]);

  useEffect(() => {
    if (!open) return undefined;
    function closeOnEscape(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  async function toggleCollection(collection) {
    const isInCollection = collection.documents?.some((document) => String(document?._id || document) === documentId);
    setBusyCollectionId(collection._id);
    setActionError('');
    setMessage('');
    try {
      const path = `/features/collections/${collection._id}/documents/${documentId}`;
      if (isInCollection) await api.delete(path);
      else await api.put(path);
      setCollections((items) => items.map((item) => item._id === collection._id
        ? {
          ...item,
          documents: isInCollection
            ? item.documents.filter((document) => String(document?._id || document) !== documentId)
            : [...(item.documents || []), { _id: documentId }]
        }
        : item));
      setMessage(isInCollection ? 'Đã bỏ tài liệu khỏi bộ sưu tập.' : 'Đã thêm tài liệu vào bộ sưu tập.');
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setBusyCollectionId('');
    }
  }

  async function createCollection(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setCreating(true);
    setActionError('');
    setMessage('');
    try {
      const { data } = await api.post('/features/collections', Object.fromEntries(new FormData(form)));
      setCollections((items) => [data.collection, ...items]);
      setShowCreateForm(false);
      setMessage('Đã tạo bộ sưu tập. Chọn bộ sưu tập để thêm tài liệu.');
      form.reset();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setCreating(false);
    }
  }

  if (!user) {
    return <Link to="/login" className="text-sm font-bold text-brand-600 hover:underline">Đăng nhập để lưu vào bộ sưu tập</Link>;
  }

  return (
    <>
      <button type="button" className="button-secondary !px-3 !py-2 text-sm" onClick={() => setOpen(true)}>
        ＋ Thêm vào bộ sưu tập
      </button>
      {open && createPortal(
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="collection-picker-title"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 id="collection-picker-title" className="text-lg font-extrabold">Thêm vào bộ sưu tập</h2>
                <p className="mt-1 text-sm text-muted">Chọn danh sách cá nhân để lưu tài liệu này.</p>
              </div>
              <button type="button" aria-label="Đóng" className="rounded-lg px-2 py-1 text-muted hover:bg-slate-100" onClick={() => setOpen(false)}>×</button>
            </div>
            {loadError && (
              <div className="notice-error mb-3 flex flex-wrap items-center justify-between gap-2">
                <span>{loadError}</span>
                <button type="button" className="font-bold underline" onClick={() => setReloadKey((key) => key + 1)}>Thử lại</button>
              </div>
            )}
            {actionError && <p className="notice-error mb-3" role="alert">{actionError}</p>}
            {message && <p className="notice-success mb-3" role="status">{message}</p>}
            {loading ? (
              <p className="py-8 text-center text-sm text-muted">Đang tải bộ sưu tập…</p>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto">
                {collections.map((collection) => {
                  const isInCollection = collection.documents?.some((document) => String(document?._id || document) === documentId);
                  return (
                    <button
                      type="button"
                      key={collection._id}
                      disabled={Boolean(busyCollectionId)}
                      onClick={() => toggleCollection(collection)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-100 px-3 py-3 text-left hover:border-brand-200 hover:bg-brand-50 disabled:opacity-60"
                    >
                      <span className="min-w-0">
                        <strong className="block truncate text-sm text-ink">{collection.name}</strong>
                        <span className="text-xs text-muted">{collection.documents?.length || 0} tài liệu</span>
                      </span>
                      <span className={`shrink-0 text-xs font-bold ${isInCollection ? 'text-emerald-700' : 'text-brand-600'}`}>
                        {busyCollectionId === collection._id ? 'Đang lưu…' : isInCollection ? '✓ Đã thêm' : '+ Thêm'}
                      </span>
                    </button>
                  );
                })}
                {!collections.length && !loadError && (
                  <p className="py-5 text-center text-sm text-muted">Bạn chưa có bộ sưu tập nào.</p>
                )}
              </div>
            )}
            {showCreateForm ? (
              <form className="mt-4 space-y-3 border-t border-slate-100 pt-4" onSubmit={createCollection}>
                <input className="field" name="name" required maxLength="100" placeholder="Tên bộ sưu tập" />
                <textarea className="field min-h-16" name="description" maxLength="500" placeholder="Mô tả (không bắt buộc)" />
                <div className="flex justify-end gap-2">
                  <button type="button" className="button-secondary !px-3 !py-2" onClick={() => setShowCreateForm(false)}>Hủy</button>
                  <button type="submit" className="button-primary !px-3 !py-2" disabled={creating}>{creating ? 'Đang tạo…' : 'Tạo bộ sưu tập'}</button>
                </div>
              </form>
            ) : (
              <button type="button" className="mt-4 border-t border-slate-100 pt-4 text-sm font-bold text-brand-600 hover:underline" onClick={() => setShowCreateForm(true)}>
                + Tạo bộ sưu tập mới
              </button>
            )}
          </section>
        </div>,
        document.body
      )}
    </>
  );
}
