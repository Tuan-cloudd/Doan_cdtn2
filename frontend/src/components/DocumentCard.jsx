import { Link } from 'react-router-dom';
import { formatDate } from '../utils/date.js';
import { useAuth } from '../context/AuthContext.jsx';
import CollectionPicker from './CollectionPicker.jsx';

const formatStyles = {
  pdf: 'bg-rose-50 text-rose-700',
  word: 'bg-blue-50 text-blue-700',
  powerpoint: 'bg-amber-50 text-amber-700',
  excel: 'bg-emerald-50 text-emerald-700'
};

function getFileFormat(document) {
  const extension = document.originalName?.split('.').pop()?.toLowerCase();
  const mimeType = document.mimeType?.toLowerCase() || '';
  if (extension === 'pdf' || mimeType.includes('pdf')) return { label: 'PDF', style: formatStyles.pdf };
  if (['doc', 'docx'].includes(extension) || mimeType.includes('word') || mimeType.includes('msword')) {
    return { label: extension === 'doc' ? 'DOC' : 'DOCX', style: formatStyles.word };
  }
  if (['ppt', 'pptx'].includes(extension) || mimeType.includes('presentation') || mimeType.includes('powerpoint')) {
    return { label: extension === 'ppt' ? 'PPT' : 'PPTX', style: formatStyles.powerpoint };
  }
  if (['xls', 'xlsx'].includes(extension) || mimeType.includes('excel') || mimeType.includes('spreadsheet')) {
    return { label: extension === 'xls' ? 'XLS' : 'XLSX', style: formatStyles.excel };
  }
  return null;
}

const typeIcon = (type = '') => type.toLowerCase().includes('đề') ? '▤' : type.toLowerCase().includes('bài') ? '▧' : '▱';

export default function DocumentCard({ document, showCollectionAction = false, onRemoveDocument, showFileName = false }) {
  const { user } = useAuth();
  const fileFormat = getFileFormat(document);
  const canShowCollectionAction = showCollectionAction && Boolean(user);
  return (
    <article className="card group flex h-full flex-col p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-card">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[10px] font-extrabold ${fileFormat?.style || 'bg-brand-50 text-brand-600'}`}>
          {fileFormat?.label || typeIcon(document.documentType)}
        </span>
        <span className="max-w-[70%] truncate rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold tracking-wide text-emerald-700" title={document.documentType || 'Tài liệu'}>{document.documentType || 'Tài liệu'}</span>
      </div>
      <Link to={`/documents/${document._id}`} className="mt-3 line-clamp-2 min-h-10 text-base font-bold leading-5 text-ink transition-colors group-hover:text-brand-600">{document.title}</Link>
      {showFileName && <p className="mt-1 truncate text-xs text-muted" title={document.originalName}>Tệp: {document.originalName}</p>}
      <p className="mt-1 line-clamp-2 min-h-10 text-sm leading-5 text-muted">{document.description || 'Tài liệu học tập được chia sẻ bởi cộng đồng.'}</p>
      <div className="mt-3 flex min-h-6 flex-wrap content-start gap-2">
        {[document.subject, document.major].filter(Boolean).slice(0, 2).map((tag) => <span key={tag} className="max-w-full truncate rounded-lg bg-slate-50 px-2 py-1 text-[11px] text-slate-600">{tag}</span>)}
      </div>
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-muted">
        <span className="min-w-0 flex-1 truncate" title={`${document.owner?.name || 'Thành viên'} · ${formatDate(document.createdAt)}`}>{document.owner?.name || 'Thành viên'} · {formatDate(document.createdAt)}</span>
        <span className="shrink-0 font-semibold text-amber-600">★ {Number(document.averageRating || 0).toFixed(1)} <span className="font-normal text-muted">({document.ratingCount || 0})</span></span>
      </div>
      {(canShowCollectionAction || onRemoveDocument) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {canShowCollectionAction && <CollectionPicker documentId={String(document._id)} />}
          {onRemoveDocument && (
            <button type="button" className="text-sm font-bold text-rose-600 hover:underline" onClick={() => onRemoveDocument(document._id)}>
              Bỏ khỏi bộ sưu tập
            </button>
          )}
        </div>
      )}
    </article>
  );
}
