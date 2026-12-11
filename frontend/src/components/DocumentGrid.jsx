import DocumentCard from './DocumentCard.jsx';

export default function DocumentGrid({
  documents,
  loading,
  empty = 'Chưa có tài liệu phù hợp.',
  showCollectionAction = false,
  onRemoveDocument,
  showFileName = false
}) {
  if (loading) return (
    <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3" role="status" aria-label="Đang tải danh sách tài liệu">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="card min-h-[270px] animate-pulse p-5">
          <div className="flex justify-between"><span className="h-12 w-12 rounded-2xl bg-slate-100" /><span className="h-6 w-24 rounded-full bg-slate-100" /></div>
          <div className="mt-5 h-5 w-4/5 rounded bg-slate-100" />
          <div className="mt-3 h-4 rounded bg-slate-50" />
          <div className="mt-2 h-4 w-2/3 rounded bg-slate-50" />
          <div className="mt-8 border-t border-slate-100 pt-4"><div className="h-4 w-1/2 rounded bg-slate-100" /></div>
        </div>
      ))}
      <span className="sr-only">Đang tải tài liệu…</span>
    </div>
  );
  if (!documents.length) return (
    <div className="rounded-2xl border border-dashed border-blue-200 bg-white px-5 py-12 text-center text-muted sm:py-14">
      <span aria-hidden="true" className="mb-3 inline-grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-xl text-brand-600">▱</span>
      <p>{empty}</p>
    </div>
  );
  return (
    <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
      {documents.map((document) => (
        <DocumentCard
          key={document._id}
          document={document}
          showCollectionAction={showCollectionAction}
          onRemoveDocument={onRemoveDocument}
          showFileName={showFileName}
        />
      ))}
    </div>
  );
}
