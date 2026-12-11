import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import DocumentGrid from '../components/DocumentGrid.jsx';
import { api, getErrorMessage } from '../services/api.js';

export default function CollectionDetail() {
  const { id } = useParams();
  const [collection, setCollection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [removingId, setRemovingId] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setCollection(null);
    setError('');
    api.get(`/features/collections/${id}`)
      .then(({ data }) => { if (active) setCollection(data.collection); })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.status === 404
          ? 'Không tìm thấy bộ sưu tập hoặc bạn không có quyền truy cập.'
          : getErrorMessage(err));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  async function removeDocument(documentId) {
    if (removingId) return;
    setRemovingId(documentId);
    setError('');
    setMessage('');
    try {
      await api.delete(`/features/collections/${id}/documents/${documentId}`);
      setCollection((current) => ({
        ...current,
        documents: current.documents.filter((document) => document._id !== documentId)
      }));
      setMessage('Đã bỏ tài liệu khỏi bộ sưu tập. Tài liệu gốc vẫn được giữ nguyên.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setRemovingId('');
    }
  }

  return (
    <div className="page-wrap py-12">
      <Link to="/collections" className="mb-6 inline-flex text-sm font-semibold text-muted hover:text-brand-600">← Quay lại danh sách bộ sưu tập</Link>
      {loading ? (
        <p className="py-20 text-center text-muted">Đang tải bộ sưu tập…</p>
      ) : error && !collection ? (
        <div className="card p-6">
          <p className="notice-error" role="alert">{error}</p>
        </div>
      ) : collection ? (
        <>
          <header className="mb-7 rounded-3xl bg-gradient-to-br from-brand-700 to-brand-500 p-6 text-white shadow-card sm:p-9">
            <p className="text-xs font-bold uppercase tracking-[.15em] text-blue-100">Bộ sưu tập cá nhân</p>
            <h1 className="mt-2 break-words text-3xl font-black">{collection.name}</h1>
            {collection.description && <p className="mt-3 max-w-3xl whitespace-pre-wrap text-sm leading-6 text-blue-50">{collection.description}</p>}
            <p className="mt-5 text-sm text-blue-100">{collection.documents?.length || 0} tài liệu</p>
          </header>
          {error && <p className="notice-error mb-4" role="alert">{error}</p>}
          {message && <p className="notice-success mb-4" role="status">{message}</p>}
          <DocumentGrid
            documents={collection.documents || []}
            loading={false}
            showFileName
            onRemoveDocument={removeDocument}
            empty="Bộ sưu tập này chưa có tài liệu. Hãy tìm tài liệu phù hợp rồi thêm vào bộ sưu tập."
          />
          {removingId && <p className="mt-3 text-right text-xs text-muted">Đang cập nhật bộ sưu tập…</p>}
        </>
      ) : null}
    </div>
  );
}
