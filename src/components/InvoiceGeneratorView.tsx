import { ArrowLeft, Copy, Download, Printer } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BusinessProfile, CurrencyCode, Deal } from '../types';
import { formatCurrency, getDealPayments } from '../utils/currency';
import { CurrencySelect } from './CurrencySelect';

interface InvoiceGeneratorViewProps {
  deals: Deal[];
  currency: CurrencyCode;
  businessProfile: BusinessProfile;
  initialDealId: string | null;
  onCurrencyChange: (next: CurrencyCode) => void;
  onBusinessProfileChange: (next: BusinessProfile) => void;
  onBackToDashboard: () => void;
}

type DocType = 'receipt' | 'invoice';
type DownloadFormat = 'html' | 'csv' | 'json' | 'txt';

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function InvoiceGeneratorView({
  deals,
  currency,
  businessProfile,
  initialDealId,
  onCurrencyChange,
  onBusinessProfileChange,
  onBackToDashboard,
}: InvoiceGeneratorViewProps) {
  const clientNames = useMemo(
    () => Array.from(new Set(deals.map((d) => d.client).filter(Boolean))),
    [deals]
  );

  const initialMatch = initialDealId
    ? deals.find((d) => d.id === initialDealId)
    : deals[0];

  const [selectedClient, setSelectedClient] = useState<string>(
    initialMatch?.client || clientNames[0] || ''
  );
  const [selectedDealScope, setSelectedDealScope] = useState<string>(
    initialMatch?.id || ''
  );
  const [docType, setDocType] = useState<DocType>('receipt');
  const [taxPctInput, setTaxPctInput] = useState<string>('0');
  const [issueDate, setIssueDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  const [downloadFormat, setDownloadFormat] = useState<DownloadFormat>('html');
  const [downloadOutput, setDownloadOutput] = useState<string | null>(null);
  const [downloadStatus, setDownloadStatus] = useState<string>('');
  const [downloadReadyLabel, setDownloadReadyLabel] = useState(false);

  useEffect(() => {
    if (!initialDealId) return;
    const match = deals.find((d) => d.id === initialDealId);
    if (match) {
      setSelectedClient(match.client);
      setSelectedDealScope(match.id);
    }
  }, [initialDealId, deals]);

  const clientDeals = useMemo(
    () => deals.filter((d) => d.client === selectedClient),
    [deals, selectedClient]
  );

  useEffect(() => {
    if (clientDeals.length === 0) return;
    if (
      selectedDealScope !== '__ALL__' &&
      !clientDeals.some((d) => d.id === selectedDealScope)
    ) {
      setSelectedDealScope(clientDeals[0].id);
    }
  }, [clientDeals, selectedDealScope]);

  const selectedDeals = useMemo(() => {
    if (selectedDealScope === '__ALL__') return clientDeals;
    const one = clientDeals.find((d) => d.id === selectedDealScope);
    return one ? [one] : clientDeals.slice(0, 1);
  }, [clientDeals, selectedDealScope]);

  const contact =
    (selectedDeals.find((d) => d.contact) || {}).contact || 'No contact on file';

  const docLabel = docType === 'receipt' ? 'PAYMENT RECEIPT' : 'DEAL INVOICE';
  const docNumber =
    (docType === 'receipt' ? 'RCP-' : 'INV-') +
    (selectedDeals[0] ? selectedDeals[0].id.replace('DL-', '') : '1001');
  const dealRef =
    selectedDeals.length > 1
      ? `${selectedDeals.length} Deals`
      : selectedDeals[0]?.id || '—';
  const dealCategory =
    selectedDeals.length === 1
      ? selectedDeals[0].category
      : 'Multiple Offerings';

  const subtotal = selectedDeals.reduce(
    (s, d) => s + (Number(d.total) || 0),
    0
  );
  const paid = selectedDeals.reduce((s, d) => s + (Number(d.paid) || 0), 0);
  const taxPct = Math.max(0, parseFloat(taxPctInput) || 0);
  const taxAmt = subtotal * (taxPct / 100);
  const grandTotal = subtotal + taxAmt;
  const balance = Math.max(0, grandTotal - paid);

  const bizName = businessProfile.name.trim() || 'Mishraj Mannage';

  const recordedPayments = useMemo(
    () =>
      selectedDeals.flatMap((d) =>
        getDealPayments(d).map((p) => ({
          ...p,
          dealTitle: d.title,
        }))
      ),
    [selectedDeals]
  );

  function handleCopyReceipt() {
    const text = [
      `${docLabel} — ${docNumber}`,
      `From: ${bizName} (${businessProfile.contact})`,
      `To: ${selectedClient}`,
      `Date: ${issueDate}`,
      '',
      'ITEMS:',
      ...selectedDeals.map((d) => `- ${d.title}: ${formatCurrency(d.total, currency)}`),
      '',
      `Total: ${formatCurrency(grandTotal, currency)}`,
      `Paid: ${formatCurrency(paid, currency)}`,
      `Balance Due: ${formatCurrency(balance, currency)}`,
      '',
      businessProfile.footer,
    ].join('\n');

    try {
      if (navigator.clipboard) navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    setCopiedReceipt(true);
    window.setTimeout(() => setCopiedReceipt(false), 1800);
  }

  function buildDownloadPayload(fmt: DownloadFormat): string {
    if (fmt === 'json') {
      return JSON.stringify(
        {
          documentType: docLabel,
          documentNumber: docNumber,
          issuedDate: issueDate,
          currency,
          from: {
            name: bizName,
            contact: businessProfile.contact,
            taxId: businessProfile.taxId.trim(),
          },
          client: selectedClient,
          taxPercent: taxPct,
          totals: {
            subtotal: formatCurrency(subtotal, currency),
            tax: formatCurrency(taxAmt, currency),
            total: formatCurrency(grandTotal, currency),
            paid: formatCurrency(paid, currency),
            balanceDue: formatCurrency(balance, currency),
          },
          deals: selectedDeals,
        },
        null,
        2
      );
    }

    if (fmt === 'csv') {
      const header = [
        'DocNumber',
        'Type',
        'Date',
        'Client',
        'DealTitle',
        'Currency',
        'Total',
        'Paid',
        'BalanceDue',
      ].join(',');
      const rows = selectedDeals.map((d) =>
        [
          docNumber,
          `"${docLabel}"`,
          issueDate,
          `"${(selectedClient || '').replace(/"/g, '""')}"`,
          `"${(d.title || '').replace(/"/g, '""')}"`,
          currency,
          d.total,
          d.paid,
          Math.max(0, (Number(d.total) || 0) - (Number(d.paid) || 0)),
        ].join(',')
      );
      return [header, ...rows].join('\n');
    }

    if (fmt === 'html') {
      const itemsHtml = selectedDeals
        .map(
          (d) =>
            `<tr><td style="padding:10px 0;border-bottom:1px solid #e5e5e5;">${escapeHtml(d.title)}</td><td style="text-align:right;padding:10px 0;border-bottom:1px solid #e5e5e5;font-family:monospace;">${formatCurrency(d.total, currency)}</td></tr>`
        )
        .join('');
      return `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${docNumber} — ${escapeHtml(selectedClient)}</title></head><body style="font-family:-apple-system,BlinkMacSystemFont,sans-serif;color:#1D1D1F;max-width:680px;margin:48px auto;padding:40px;border:1px solid rgba(0,0,0,0.08);border-radius:16px;"><p style="font-size:11px;letter-spacing:0.12em;color:#9A7B2C;margin:0 0 8px 0;font-weight:600;">${escapeHtml(docLabel)}</p><h2 style="margin:0 0 4px 0;font-size:28px;letter-spacing:-0.02em;">${escapeHtml(bizName)}</h2><p style="font-family:monospace;font-size:13px;color:#515154;"><strong>${docNumber}</strong> · Issued ${issueDate}</p><p style="font-size:14px;margin-top:24px;"><strong>Issued To:</strong> ${escapeHtml(selectedClient)}</p><table style="width:100%;border-collapse:collapse;margin:24px 0;"><thead><tr><th style="text-align:left;border-bottom:1px solid #1D1D1F;padding:8px 0;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;">Description</th><th style="text-align:right;border-bottom:1px solid #1D1D1F;padding:8px 0;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;">Amount</th></tr></thead><tbody>${itemsHtml}</tbody></table><p style="font-size:14px;"><strong>Total:</strong> ${formatCurrency(grandTotal, currency)} · <strong>Paid:</strong> ${formatCurrency(paid, currency)} · <strong>Balance Due:</strong> ${formatCurrency(balance, currency)}</p><p style="color:#86868B;font-size:12px;margin-top:28px;border-top:1px solid #e5e5e5;padding-top:16px;">${escapeHtml(businessProfile.footer)}</p></body></html>`;
    }

    return [
      `${docLabel} — ${docNumber}`,
      `From: ${bizName} (${businessProfile.contact})`,
      `To: ${selectedClient}`,
      `Date: ${issueDate}`,
      '',
      ...selectedDeals.map(
        (d) => `- ${d.title}: ${formatCurrency(d.total, currency)}`
      ),
      '',
      `Total: ${formatCurrency(grandTotal, currency)} | Paid: ${formatCurrency(paid, currency)} | Balance Due: ${formatCurrency(balance, currency)}`,
      businessProfile.footer,
    ].join('\n');
  }

  function handleDownload() {
    const payload = buildDownloadPayload(downloadFormat);
    setDownloadOutput(payload);
    setDownloadStatus(`Generated ${downloadFormat.toUpperCase()} & copied to clipboard`);
    setDownloadReadyLabel(true);
    window.setTimeout(() => setDownloadReadyLabel(false), 1800);

    try {
      if (navigator.clipboard) navigator.clipboard.writeText(payload);
    } catch {
      // ignore
    }

    try {
      const mimeTypes: Record<DownloadFormat, string> = {
        html: 'text/html;charset=utf-8',
        csv: 'text/csv;charset=utf-8',
        json: 'application/json;charset=utf-8',
        txt: 'text/plain;charset=utf-8',
      };
      const blob = new Blob([payload], { type: mimeTypes[downloadFormat] });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${docNumber.toLowerCase()}.${downloadFormat}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Apple Frosted Glass Header */}
      <header className="no-print bg-surface/80 backdrop-blur-2xl backdrop-saturate-150 border-b border-hairline sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={onBackToDashboard}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full border border-hairline bg-surface text-ink hover:border-hairline-strong text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span className="sm:hidden">Back</span>
                <span className="hidden sm:inline">Dashboard</span>
              </button>
              <span className="hidden md:inline font-display text-[17px] font-semibold tracking-[-0.02em] text-ink pl-2 truncate">
                Mishraj Mannage
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <CurrencySelect value={currency} onChange={onCurrencyChange} />
              <button
                type="button"
                onClick={() => window.print()}
                aria-label="Print or save PDF"
                title="Print / PDF"
                className="inline-flex items-center justify-center gap-1.5 w-8 h-8 sm:w-auto sm:px-3.5 sm:py-1.5 rounded-full border border-hairline bg-surface text-ink hover:border-hairline-strong text-xs font-medium transition-colors cursor-pointer shrink-0"
              >
                <Printer className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span className="hidden sm:inline">Print / PDF</span>
              </button>
              <button
                type="button"
                onClick={handleCopyReceipt}
                className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-ink text-canvas hover:opacity-90 active:scale-[0.98] text-xs font-medium transition-all cursor-pointer whitespace-nowrap shadow-sm shrink-0"
              >
                <Copy className="w-3.5 h-3.5 text-gold-bright" strokeWidth={1.75} />
                <span>
                  {copiedReceipt ? (
                    'Copied'
                  ) : (
                    <>
                      <span className="sm:hidden">Copy</span>
                      <span className="hidden sm:inline">Copy Text</span>
                    </>
                  )}
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main 2-Column Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-7 items-start">
        {/* Left Settings Bento Cards */}
        <section
          aria-label="Invoice and receipt settings"
          className="no-print lg:col-span-5 flex flex-col gap-5"
        >
          <article className="bg-surface border border-hairline rounded-[20px] shadow-bento p-4 sm:p-6 flex flex-col gap-4">
            <h1 className="font-display text-lg font-semibold tracking-tight text-ink">
              1. Select Client &amp; Deal
            </h1>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-ink">Client</span>
              <select
                value={selectedClient}
                onChange={(e) => {
                  const next = e.target.value;
                  setSelectedClient(next);
                  const firstDeal = deals.find((d) => d.client === next);
                  setSelectedDealScope(firstDeal?.id || '');
                }}
                className="w-full rounded-xl border border-transparent bg-canvas px-3.5 py-2.5 text-sm text-ink focus:bg-surface focus:border-hairline-strong focus:outline-none"
              >
                {clientNames.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-ink">Deal Scope</span>
              <select
                value={selectedDealScope}
                onChange={(e) => setSelectedDealScope(e.target.value)}
                className="w-full rounded-xl border border-transparent bg-canvas px-3.5 py-2.5 text-sm text-ink focus:bg-surface focus:border-hairline-strong focus:outline-none"
              >
                {clientDeals.length > 1 && (
                  <option value="__ALL__">
                    All Deals Combined ({clientDeals.length})
                  </option>
                )}
                {clientDeals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} ({formatCurrency(d.total, currency)})
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-col gap-1.5 pt-1">
              <span className="text-xs font-medium text-ink">Document Type</span>
              <div
                className="grid grid-cols-2 rounded-full bg-canvas p-1"
                role="tablist"
                aria-label="Document type"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={docType === 'receipt'}
                  onClick={() => setDocType('receipt')}
                  className={`py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                    docType === 'receipt'
                      ? 'bg-surface text-ink shadow-pill'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  Payment Receipt
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={docType === 'invoice'}
                  onClick={() => setDocType('invoice')}
                  className={`py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                    docType === 'invoice'
                      ? 'bg-surface text-ink shadow-pill'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  Deal Invoice
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-ink">
                  GST / Tax (%)
                </span>
                <input
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  value={taxPctInput}
                  onChange={(e) => setTaxPctInput(e.target.value)}
                  className="w-full rounded-xl border border-transparent bg-canvas px-3.5 py-2.5 font-mono text-sm text-ink focus:bg-surface focus:border-hairline-strong focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-ink">Issue Date</span>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full rounded-xl border border-transparent bg-canvas px-3.5 py-2.5 text-sm text-ink focus:bg-surface focus:border-hairline-strong focus:outline-none"
                />
              </label>
            </div>
          </article>

          <article className="bg-surface border border-hairline rounded-[20px] shadow-bento p-4 sm:p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
                2. Business Details
              </h2>
              <span className="text-xs font-medium text-olive">Saved locally</span>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-ink">
                Business / Sender Name
              </span>
              <input
                type="text"
                value={businessProfile.name}
                onChange={(e) =>
                  onBusinessProfileChange({
                    ...businessProfile,
                    name: e.target.value,
                  })
                }
                className="w-full rounded-xl border border-transparent bg-canvas px-3.5 py-2.5 text-sm text-ink focus:bg-surface focus:border-hairline-strong focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-ink">
                  Phone / Email
                </span>
                <input
                  type="text"
                  value={businessProfile.contact}
                  onChange={(e) =>
                    onBusinessProfileChange({
                      ...businessProfile,
                      contact: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-transparent bg-canvas px-3.5 py-2.5 text-sm text-ink focus:bg-surface focus:border-hairline-strong focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-ink">
                  GSTIN / Tax ID
                </span>
                <input
                  type="text"
                  value={businessProfile.taxId}
                  onChange={(e) =>
                    onBusinessProfileChange({
                      ...businessProfile,
                      taxId: e.target.value,
                    })
                  }
                  placeholder="Optional"
                  className="w-full rounded-xl border border-transparent bg-canvas px-3.5 py-2.5 font-mono text-xs text-ink focus:bg-surface focus:border-hairline-strong focus:outline-none"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-ink">
                Payment / Thank-You Note
              </span>
              <textarea
                rows={2}
                value={businessProfile.footer}
                onChange={(e) =>
                  onBusinessProfileChange({
                    ...businessProfile,
                    footer: e.target.value,
                  })
                }
                className="w-full rounded-xl border border-transparent bg-canvas px-3.5 py-2.5 text-sm text-ink focus:bg-surface focus:border-hairline-strong focus:outline-none"
              />
            </label>
          </article>
        </section>

        {/* Right Floating Paper Sheet (7 cols) */}
        <section
          aria-label="Live receipt and invoice preview"
          className="lg:col-span-7"
        >
          <article className="bg-surface border border-hairline rounded-[24px] shadow-bento p-5 sm:p-10 flex flex-col gap-6 sm:gap-8">
            <header className="flex flex-wrap items-start justify-between gap-4 pb-5 sm:pb-6 border-b border-hairline">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-gold uppercase tracking-[0.14em]">
                  {docLabel}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.03em] text-ink mt-1 break-words">
                  {bizName}
                </h2>
                <p className="text-xs text-ink-secondary mt-1 break-words">
                  {businessProfile.contact}
                </p>
                {businessProfile.taxId.trim() && (
                  <p className="font-mono text-xs text-ink-muted mt-0.5 break-all">
                    Tax ID / GSTIN: {businessProfile.taxId.trim()}
                  </p>
                )}
              </div>
              <div className="text-left sm:text-right flex flex-col sm:items-end gap-1.5">
                {balance === 0 ? (
                  <span className="text-xs font-semibold tracking-wider uppercase text-olive">
                    PAID IN FULL
                  </span>
                ) : (
                  <span className="text-xs font-semibold tracking-wider uppercase text-gold">
                    BALANCE DUE
                  </span>
                )}
                <p className="font-mono text-sm font-medium text-ink mt-1">
                  {docNumber}
                </p>
                <p className="text-xs text-ink-muted">Issued {issueDate}</p>
              </div>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-canvas rounded-2xl p-4">
              <div>
                <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  Issued To
                </span>
                <p className="font-semibold text-sm text-ink mt-0.5">
                  {selectedClient || 'Client'}
                </p>
                <p className="text-xs text-ink-secondary">{contact}</p>
              </div>
              <div className="sm:text-right">
                <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  Deal Reference
                </span>
                <p className="font-mono text-sm text-ink mt-0.5">{dealRef}</p>
                <p className="text-xs text-ink-secondary">{dealCategory}</p>
              </div>
            </div>

            <div className="border border-hairline rounded-2xl overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-canvas/70 border-b border-hairline">
                  <tr>
                    <th
                      scope="col"
                      className="py-3 px-4 text-[11px] font-medium uppercase tracking-wider text-ink-muted"
                    >
                      Description &amp; Deliverables
                    </th>
                    <th
                      scope="col"
                      className="py-3 px-4 text-[11px] font-medium uppercase tracking-wider text-ink-muted text-right"
                    >
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {selectedDeals.map((d) => {
                    const delivs = (d.deliverables || []).map((x) => x.text).join(', ');
                    return (
                      <tr key={d.id}>
                        <td className="py-4 px-4">
                          <div className="font-medium text-sm text-ink">
                            {d.title}
                          </div>
                          {delivs && (
                            <div className="text-xs text-ink-muted mt-0.5">
                              {delivs}
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-4 text-right font-mono text-sm font-medium text-ink tabular-nums">
                          {formatCurrency(d.total, currency)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col items-end gap-2 pt-1">
              <div className="w-full sm:w-72 flex flex-col gap-2">
                <div className="flex items-center justify-between text-sm text-ink-secondary">
                  <span>Subtotal</span>
                  <span className="font-mono text-ink tabular-nums">
                    {formatCurrency(subtotal, currency)}
                  </span>
                </div>
                {taxPct > 0 && (
                  <div className="flex items-center justify-between text-sm text-ink-secondary">
                    <span>GST / Tax ({taxPct}%)</span>
                    <span className="font-mono text-ink tabular-nums">
                      {formatCurrency(taxAmt, currency)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between pt-2.5 border-t border-hairline font-medium text-sm text-ink">
                  <span>Total Deal Value</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(grandTotal, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm text-olive">
                  <span>Amount Settled</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(paid, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2.5 border-t border-hairline-strong font-semibold text-sm text-ink">
                  <span>Balance Due</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(balance, currency)}
                  </span>
                </div>
              </div>
            </div>

            {recordedPayments.length > 0 && (
              <div className="bg-canvas rounded-2xl p-4 flex flex-col gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  Recorded Payments
                </span>
                <div className="flex flex-col gap-1.5">
                  {recordedPayments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-baseline justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] text-ink-muted">
                          {p.date || '—'}
                        </span>
                        <span className="font-medium text-ink ml-2">
                          {p.method}
                        </span>
                        {selectedDeals.length > 1 && (
                          <span className="text-ink-muted ml-1.5">
                            · {p.dealTitle}
                          </span>
                        )}
                        {p.note && (
                          <span className="text-ink-muted ml-1.5">
                            — {p.note}
                          </span>
                        )}
                      </div>
                      <span className="font-mono font-medium text-olive tabular-nums shrink-0">
                        {formatCurrency(p.amount, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <footer className="pt-5 border-t border-hairline">
              <p className="text-xs text-ink-muted text-balance leading-relaxed">
                {businessProfile.footer}
              </p>
            </footer>
          </article>

          {/* Bottom Download Bar */}
          <div className="no-print mt-4 bg-surface border border-hairline rounded-[20px] shadow-bento p-4 flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="flex items-center gap-2 min-w-0 w-full sm:w-auto">
                <span className="text-xs font-medium text-ink-muted shrink-0">
                  Format:
                </span>
                <select
                  aria-label="Download format"
                  value={downloadFormat}
                  onChange={(e) =>
                    setDownloadFormat(e.target.value as DownloadFormat)
                  }
                  className="flex-1 sm:flex-initial min-w-0 max-w-full rounded-full border border-hairline bg-canvas px-3.5 py-1.5 text-xs font-medium text-ink focus:border-hairline-strong focus:outline-none cursor-pointer"
                >
                  <option value="html">HTML Document (.html)</option>
                  <option value="csv">CSV Spreadsheet (.csv)</option>
                  <option value="json">JSON Data (.json)</option>
                  <option value="txt">Text Receipt (.txt)</option>
                </select>
              </label>

              <button
                type="button"
                onClick={handleDownload}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-full bg-ink text-canvas hover:opacity-90 active:scale-[0.98] text-xs font-medium transition-all cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-gold-bright" strokeWidth={1.75} />
                <span>{downloadReadyLabel ? 'Ready!' : 'Download'}</span>
              </button>
            </div>

            {downloadOutput !== null && (
              <div className="flex flex-col gap-2 pt-2 border-t border-hairline">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-olive">{downloadStatus}</span>
                  <button
                    type="button"
                    onClick={() => setDownloadOutput(null)}
                    className="text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
                  >
                    Hide
                  </button>
                </div>
                <textarea
                  readOnly
                  rows={5}
                  aria-label="Generated export content"
                  value={downloadOutput}
                  className="w-full rounded-xl border border-hairline bg-canvas p-3.5 font-mono text-xs text-ink focus:outline-none"
                />
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
