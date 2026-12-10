import { useEffect, useRef, useState } from 'react';
import { api } from '../services/api.js';

export default function OfficeDocumentPreview({ documentId, format }) {
  const containerRef = useRef(null);
  const [status, setStatus] = useState('loading');
  const [sheets, setSheets] = useState([]);
  const [activeSheet, setActiveSheet] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let viewer = null;
    const controller = new AbortController();
    const container = containerRef.current;

    setStatus('loading');
    setSheets([]);
    setActiveSheet(0);
    container?.replaceChildren();

    async function renderPreview() {
      try {
        const { data } = await api.get(`/documents/${encodeURIComponent(documentId)}/file`, {
          responseType: 'arraybuffer',
          signal: controller.signal
        });
        if (cancelled) return;

        if (format === 'xls' || format === 'xlsx') {
          const XLSX = await import('@e965/xlsx');
          if (cancelled) return;

          const workbook = XLSX.read(new Uint8Array(data), {
            type: 'array',
            cellFormula: false,
            cellHTML: false,
            cellStyles: false,
            sheetRows: 101
          });
          setSheets(workbook.SheetNames.map((name) => {
            const rows = XLSX.utils.sheet_to_json(workbook.Sheets[name], {
              header: 1,
              raw: false,
              defval: '',
              blankrows: false
            });
            return { name, rows: rows.slice(0, 100).map((row) => row.slice(0, 20).map(String)) };
          }));
        } else if (format === 'docx') {
          const { renderAsync } = await import('docx-preview');
          await renderAsync(data, container, container, { renderAltChunks: false });
          restrictDocumentLinks(container);
        } else {
          const { PptxViewer, RECOMMENDED_ZIP_LIMITS } = await import('@aiden0z/pptx-renderer');
          if (cancelled) return;

          const nextViewer = await PptxViewer.open(data, container, {
            externalMedia: 'block',
            lazyMedia: true,
            lazySlides: true,
            listOptions: { windowed: true, initialSlides: 4, batchSize: 4 },
            zipLimits: RECOMMENDED_ZIP_LIMITS
          });
          if (cancelled) nextViewer.destroy();
          else viewer = nextViewer;
        }

        if (!cancelled) setStatus('ready');
      } catch (error) {
        if (cancelled || controller.signal.aborted) return;
        if (error.response?.status === 404) setStatus('missing');
        else {
          console.error('Không thể tạo bản xem trước tài liệu:', error);
          setStatus('error');
        }
      }
    }

    renderPreview();
    return () => {
      cancelled = true;
      controller.abort();
      viewer?.destroy();
      container?.replaceChildren();
    };
  }, [documentId, format]);

  return <section className="card mt-6 w-full min-w-0 max-w-full overflow-hidden">
    <div className="border-b border-slate-100 px-5 py-3">
      <h2 className="font-bold">Xem trước {format.toUpperCase()}</h2>
    </div>
    {status === 'loading' && <p className="px-5 py-4 text-sm text-muted" role="status">Đang tạo bản xem trước…</p>}
    {status === 'missing' && <p className="px-5 py-4 text-sm text-rose-600" role="alert">Không tìm thấy tệp gốc trên máy chủ. Hãy tải tài liệu lên lại hoặc liên hệ quản trị viên.</p>}
    {status === 'error' && <p className="px-5 py-4 text-sm text-rose-600" role="alert">Không thể xem trước tệp này. Bạn vẫn có thể tải xuống bằng nút bên cạnh.</p>}
    {(format === 'xls' || format === 'xlsx') && status === 'ready'
      ? <div className="max-h-[720px] min-h-[320px] w-full max-w-full overflow-auto bg-slate-100 p-3 sm:p-6">
        {sheets.length > 0
          ? <>
            <div className="mb-3 flex flex-wrap gap-2" role="tablist" aria-label="Trang tính">
              {sheets.map((sheet, index) => <button
                key={sheet.name}
                type="button"
                role="tab"
                aria-selected={activeSheet === index}
                onClick={() => setActiveSheet(index)}
                className={`rounded-lg px-3 py-2 text-sm font-semibold ${activeSheet === index ? 'bg-brand-600 text-white' : 'bg-white text-ink'}`}
              >{sheet.name}</button>)}
            </div>
            <p className="mb-2 text-xs text-muted">Bản xem trước hiển thị tối đa 100 dòng và 20 cột cho mỗi trang tính.</p>
            <table className="w-max min-w-full border-collapse bg-white text-left text-sm">
              <thead><tr>
                <th className="border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-muted">#</th>
                {Array.from({ length: Math.max(0, ...sheets[activeSheet].rows.map((row) => row.length)) }, (_, index) => <th key={index} className="border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-muted">{columnLabel(index)}</th>)}
              </tr></thead>
              <tbody>{sheets[activeSheet].rows.map((row, rowIndex) => <tr key={rowIndex}>
                <th className="border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-muted">{rowIndex + 1}</th>
                {row.map((cell, cellIndex) => <td key={cellIndex} className="min-w-[120px] max-w-[180px] whitespace-pre-wrap border border-slate-200 px-3 py-2">{cell}</td>)}
              </tr>)}</tbody>
            </table>
          </>
          : <p className="text-sm text-muted">Sổ làm việc này không có trang tính để hiển thị.</p>}
      </div>
      : <div
        ref={containerRef}
        className="max-h-[720px] min-h-[320px] overflow-auto bg-slate-100 p-3 sm:p-6"
        aria-busy={status === 'loading'}
      />}
  </section>;
}

function columnLabel(index) {
  let label = '';
  for (let value = index + 1; value > 0; value = Math.floor((value - 1) / 26)) {
    label = String.fromCharCode(65 + (value - 1) % 26) + label;
  }
  return label;
}

function restrictDocumentLinks(container) {
  for (const link of container.querySelectorAll('a[href]')) {
    let protocol;
    try {
      protocol = new URL(link.href, window.location.href).protocol;
    } catch {
      link.removeAttribute('href');
      continue;
    }

    if (!['http:', 'https:', 'mailto:'].includes(protocol)) {
      link.removeAttribute('href');
    } else {
      link.rel = 'noopener noreferrer';
    }
  }
}
