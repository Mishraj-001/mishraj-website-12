import { Download, FileJson, FileSpreadsheet, FileText, Upload } from 'lucide-react';
import { ChangeEvent, useMemo, useRef, useState } from 'react';
import { CurrencyCode, Deal } from '../types';
import { generateCsv, generateSummary } from '../utils/currency';

type ExportFormat = 'csv' | 'json' | 'summary';

interface ExportBackupTabProps {
  deals: Deal[];
  currency: CurrencyCode;
  onRestoreDeals: (imported: Deal[]) => void;
}

export function ExportBackupTab({
  deals,
  currency,
  onRestoreDeals,
}: ExportBackupTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [format, setFormat] = useState<ExportFormat>('csv');
  const [copiedVisible, setCopiedVisible] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [importStatus, setImportStatus] = useState<{
    message: string;
    isError: boolean;
  } | null>(null);

  const previewText = useMemo(() => {
    if (format === 'json') return JSON.stringify(deals, null, 2);
    if (format === 'summary') return generateSummary(deals, currency);
    return generateCsv(deals, currency);
  }, [deals, currency, format]);

  const formatLabels: Record<ExportFormat, string> = {
    csv: 'CSV',
    json: 'JSON',
    summary: 'Executive Summary',
  };

  function getPayload(targetFormat: ExportFormat) {
    if (targetFormat === 'json') return JSON.stringify(deals, null, 2);
    if (targetFormat === 'summary') return generateSummary(deals, currency);
    return generateCsv(deals, currency);
  }

  function handleCopy(targetFormat: ExportFormat) {
    setFormat(targetFormat);
    const text = getPayload(targetFormat);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text);
      }
    } catch {
      // ignore
    }
    setCopiedVisible(true);
    window.setTimeout(() => setCopiedVisible(false), 2000);
  }

  function handleDownloadFile(targetFormat: ExportFormat) {
    const text = getPayload(targetFormat);
    const ext = targetFormat === 'summary' ? 'txt' : targetFormat;
    const mime =
      targetFormat === 'json'
        ? 'application/json;charset=utf-8'
        : targetFormat === 'csv'
          ? 'text/csv;charset=utf-8'
          : 'text/plain;charset=utf-8';
    try {
      const blob = new Blob([text], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mishraj-mannage-ledger.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      handleCopy(targetFormat);
    }
  }

  function applyImportedJson(raw: string) {
    try {
      const parsed = JSON.parse(raw.trim());
      if (!Array.isArray(parsed)) {
        throw new Error('Expected an array');
      }
      onRestoreDeals(parsed as Deal[]);
      setImportStatus({
        message: `Restored ${parsed.length} deals successfully.`,
        isError: false,
      });
    } catch {
      setImportStatus({
        message: 'Invalid JSON format. Choose or paste an exported JSON array.',
        isError: true,
      });
    }
  }

  function handleRestore() {
    applyImportedJson(importJson);
  }

  function handleFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setImportJson(text);
      applyImportedJson(text);
    };
    reader.onerror = () => {
      setImportStatus({
        message: 'Could not read the selected file.',
        isError: true,
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <div className="flex flex-col gap-7">
      <div>
        <h1 className="font-display text-3xl sm:text-[36px] font-semibold tracking-[-0.03em] text-ink">
          Export &amp; Local Backup
        </h1>
        <p className="text-[15px] text-ink-muted mt-1">
          Everything stays on your device. Copy or download portable spreadsheets, JSON archives, or client summaries.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
        <article className="bg-surface border border-hairline rounded-[20px] shadow-bento p-4 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="w-9 h-9 rounded-full bg-canvas border border-hairline flex items-center justify-center">
                <FileSpreadsheet className="w-4 h-4 text-ink" strokeWidth={1.75} />
              </div>
              <span className="text-[11px] font-medium text-gold tracking-wide uppercase">
                Spreadsheets
              </span>
            </div>
            <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
              CSV Spreadsheet
            </h2>
            <p className="text-sm text-ink-secondary leading-relaxed mt-1.5">
              Clean tabular export for Numbers, Excel, and Google Sheets with all balances and due dates.
            </p>
          </div>
          <footer className="pt-4 border-t border-hairline flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setFormat('csv')}
              className="text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer"
            >
              Preview
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleDownloadFile('csv')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-hairline text-xs font-medium text-ink hover:border-hairline-strong bg-canvas/60 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>File</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopy('csv')}
                className="px-3.5 py-1.5 rounded-full bg-ink text-canvas text-xs font-medium hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
              >
                Copy CSV
              </button>
            </div>
          </footer>
        </article>

        <article className="bg-surface border border-hairline rounded-[20px] shadow-bento p-4 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="w-9 h-9 rounded-full bg-olive-soft border border-olive-border flex items-center justify-center">
                <FileJson className="w-4 h-4 text-olive" strokeWidth={1.75} />
              </div>
              <span className="text-[11px] font-medium text-olive tracking-wide uppercase">
                Portable Archive
              </span>
            </div>
            <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
              JSON Full Backup
            </h2>
            <p className="text-sm text-ink-secondary leading-relaxed mt-1.5">
              Preserves every deliverable milestone, payment record, and deal note for transferring devices.
            </p>
          </div>
          <footer className="pt-4 border-t border-hairline flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setFormat('json')}
              className="text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer"
            >
              Preview
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleDownloadFile('json')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-hairline text-xs font-medium text-ink hover:border-hairline-strong bg-canvas/60 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>File</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopy('json')}
                className="px-3.5 py-1.5 rounded-full bg-ink text-canvas text-xs font-medium hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
              >
                Copy JSON
              </button>
            </div>
          </footer>
        </article>

        <article className="bg-surface border border-hairline rounded-[20px] shadow-bento p-4 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="w-9 h-9 rounded-full bg-gold-soft border border-gold-border flex items-center justify-center">
                <FileText className="w-4 h-4 text-gold" strokeWidth={1.75} />
              </div>
              <span className="text-[11px] font-medium text-ink-muted tracking-wide uppercase">
                Executive Digest
              </span>
            </div>
            <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
              Printable Summary
            </h2>
            <p className="text-sm text-ink-secondary leading-relaxed mt-1.5">
              Formatted revenue totals, outstanding balances, and client breakdown ready to share or archive.
            </p>
          </div>
          <footer className="pt-4 border-t border-hairline flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setFormat('summary')}
              className="text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer"
            >
              Preview
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleDownloadFile('summary')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-hairline text-xs font-medium text-ink hover:border-hairline-strong bg-canvas/60 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>File</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopy('summary')}
                className="px-3.5 py-1.5 rounded-full bg-ink text-canvas text-xs font-medium hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
              >
                Copy Text
              </button>
            </div>
          </footer>
        </article>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <article className="bg-surface border border-hairline rounded-[20px] shadow-bento p-4 sm:p-6 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
              Live Preview{' '}
              <span className="text-sm font-normal text-ink-muted">
                · {formatLabels[format]}
              </span>
            </h2>
            {copiedVisible && (
              <span className="text-xs font-medium text-olive">
                Copied to clipboard
              </span>
            )}
          </div>
          <textarea
            readOnly
            rows={10}
            aria-label="Export output preview"
            value={previewText}
            className="w-full rounded-xl border border-hairline bg-canvas p-4 font-mono text-xs text-ink focus:outline-none focus:ring-2 focus:ring-gold/25"
          />
        </article>

        <article className="bg-surface border border-hairline rounded-[20px] shadow-bento p-4 sm:p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
                Restore from JSON Backup
              </h2>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileSelected}
                className="hidden"
                aria-label="Upload JSON backup file"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-hairline bg-canvas hover:border-hairline-strong text-xs font-medium text-ink transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-gold" strokeWidth={1.75} />
                <span>Upload .json File</span>
              </button>
            </div>
            <p className="text-xs text-ink-muted mt-1.5">
              Upload a saved `.json` archive or paste an exported JSON array below to restore your clients and deals.
            </p>
            <textarea
              rows={7}
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              placeholder="Paste JSON array of deals here..."
              aria-label="Paste JSON backup"
              className="w-full mt-3 rounded-xl border border-hairline bg-canvas p-4 font-mono text-xs text-ink placeholder:text-ink-muted focus:bg-surface focus:border-hairline-strong focus:outline-none transition-colors"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span
              className={`text-xs ${
                importStatus?.isError ? 'text-danger' : 'text-olive'
              }`}
            >
              {importStatus?.message || ''}
            </span>
            <button
              type="button"
              onClick={handleRestore}
              className="px-5 py-2 rounded-full bg-olive text-white dark:text-canvas text-xs font-medium hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap ml-auto"
            >
              Restore Backup
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}
