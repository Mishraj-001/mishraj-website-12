import { ArrowLeft, Check, Copy, Plus, Receipt, RefreshCw, Trash2, X } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { CurrencyCode, Deal, DealCategory, PaymentMethod } from '../types';
import {
  CURRENCIES,
  buildPaymentReminder,
  computeDealStatus,
  formatCurrency,
  getDealBalance,
  getDealPayments,
  toBaseInr,
} from '../utils/currency';
import { CurrencySelect } from './CurrencySelect';
import { StatusBadge } from './StatusBadge';

interface ClientDetailViewProps {
  deals: Deal[];
  currency: CurrencyCode;
  activeClientName: string;
  onSelectClient: (clientName: string) => void;
  onCurrencyChange: (next: CurrencyCode) => void;
  onBackToDashboard: () => void;
  onRecordPayment: (
    dealId: string,
    amount: number,
    method?: PaymentMethod,
    note?: string
  ) => void;
  onToggleDeliverable: (dealId: string, index: number, done: boolean) => void;
  onAddDeliverable: (dealId: string, text: string) => void;
  onRemoveDeliverable: (dealId: string, index: number) => void;
  onRenewRetainer: (dealId: string) => Deal | null;
  onSaveDeal: (dealInput: Omit<Deal, 'id'> & { id?: string }) => Deal;
  onDeleteDeal: (dealId: string) => void;
  onDeleteClient: (clientName: string) => void;
  onOpenReceipt: (dealId: string) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'NEFT', 'Card', 'Cash', 'Wire'];

export function ClientDetailView({
  deals,
  currency,
  activeClientName,
  onSelectClient,
  onCurrencyChange,
  onBackToDashboard,
  onRecordPayment,
  onToggleDeliverable,
  onAddDeliverable,
  onRemoveDeliverable,
  onRenewRetainer,
  onSaveDeal,
  onDeleteDeal,
  onDeleteClient,
  onOpenReceipt,
}: ClientDetailViewProps) {
  const clientNames = useMemo(
    () => Array.from(new Set(deals.map((d) => d.client).filter(Boolean))),
    [deals]
  );

  const currentClient = clientNames.includes(activeClientName)
    ? activeClientName
    : clientNames[0] || '';

  const clientDeals = useMemo(
    () => deals.filter((d) => d.client === currentClient),
    [deals, currentClient]
  );

  const [selectedDealId, setSelectedDealId] = useState<string | null>(
    clientDeals[0]?.id || null
  );
  const [inspPaymentInput, setInspPaymentInput] = useState('');
  const [inspPaymentMethod, setInspPaymentMethod] = useState<PaymentMethod>('UPI');
  const [inspPaymentNote, setInspPaymentNote] = useState('');
  const [inspNewMilestone, setInspNewMilestone] = useState('');
  const [copiedStatement, setCopiedStatement] = useState(false);
  const [copiedInspReminder, setCopiedInspReminder] = useState(false);
  const [confirmDeleteClient, setConfirmDeleteClient] = useState(false);
  const [confirmDeleteDealId, setConfirmDeleteDealId] = useState<string | null>(null);

  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [qmTitle, setQmTitle] = useState('');
  const [qmCat, setQmCat] = useState<DealCategory>('Website');
  const [qmTotal, setQmTotal] = useState('');
  const [qmPaid, setQmPaid] = useState('0');
  const [qmNotes, setQmNotes] = useState('');

  const activeDeal =
    clientDeals.find((d) => d.id === selectedDealId) || clientDeals[0] || null;

  const initials = (currentClient || 'CL')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  const contact =
    (clientDeals.find((d) => d.contact) || {}).contact || 'No contact saved';

  const totalVal = clientDeals.reduce((s, d) => s + (Number(d.total) || 0), 0);
  const totalPaid = clientDeals.reduce((s, d) => s + (Number(d.paid) || 0), 0);
  const balance = Math.max(0, totalVal - totalPaid);
  const pctCollected = totalVal > 0 ? Math.round((totalPaid / totalVal) * 100) : 0;

  const cfg = CURRENCIES[currency] || CURRENCIES.INR;

  function handleCopyStatement() {
    const lines = [
      `MISHRAJ MANNAGE — CLIENT STATEMENT (${currentClient})`,
      `Lifetime Value: ${formatCurrency(totalVal, currency)} | Paid: ${formatCurrency(totalPaid, currency)} | Balance: ${formatCurrency(balance, currency)}`,
      '',
      ...clientDeals.map(
        (d) =>
          `- ${d.title} (${d.category}): Paid ${formatCurrency(d.paid, currency)} of ${formatCurrency(d.total, currency)} [${computeDealStatus(d)}]`
      ),
    ].join('\n');
    try {
      if (navigator.clipboard) navigator.clipboard.writeText(lines);
    } catch {
      // ignore
    }
    setCopiedStatement(true);
    window.setTimeout(() => setCopiedStatement(false), 1800);
  }

  function handleInspectorPayment() {
    if (!activeDeal) return;
    const raw = parseFloat(inspPaymentInput);
    if (!raw || raw <= 0) return;
    onRecordPayment(activeDeal.id, raw, inspPaymentMethod, inspPaymentNote);
    setInspPaymentInput('');
    setInspPaymentNote('');
  }

  function handleInspectorAddMilestone() {
    if (!activeDeal || !inspNewMilestone.trim()) return;
    onAddDeliverable(activeDeal.id, inspNewMilestone);
    setInspNewMilestone('');
  }

  function handleCopyInspectorReminder() {
    if (!activeDeal) return;
    const msg = buildPaymentReminder(activeDeal, currency);
    try {
      if (navigator.clipboard) navigator.clipboard.writeText(msg);
    } catch {
      // ignore
    }
    setCopiedInspReminder(true);
    window.setTimeout(() => setCopiedInspReminder(false), 1800);
  }

  function handleQuickDealSubmit(e: FormEvent) {
    e.preventDefault();
    if (!qmTitle.trim()) return;
    const saved = onSaveDeal({
      client: currentClient,
      contact: contact === 'No contact saved' ? '' : contact,
      title: qmTitle.trim(),
      category: qmCat,
      total: Math.round(toBaseInr(parseFloat(qmTotal) || 0, currency)),
      paid: Math.round(toBaseInr(parseFloat(qmPaid) || 0, currency)),
      acceptedDate: new Date().toISOString().slice(0, 10),
      dueDate: '',
      notes: qmNotes.trim(),
      deliverables: [],
    });
    setSelectedDealId(saved.id);
    setQuickModalOpen(false);
    setQmTitle('');
    setQmTotal('');
    setQmPaid('0');
    setQmNotes('');
  }

  const inspTotal = activeDeal ? Number(activeDeal.total) || 0 : 0;
  const inspPaid = activeDeal ? Number(activeDeal.paid) || 0 : 0;
  const inspPct =
    inspTotal > 0 ? Math.min(100, Math.round((inspPaid / inspTotal) * 100)) : 0;
  const inspDeliverables = activeDeal?.deliverables || [];
  const inspDoneCount = inspDeliverables.filter((x) => x.done).length;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Apple Frosted Header */}
      <header className="bg-surface/80 backdrop-blur-2xl backdrop-saturate-150 border-b border-hairline sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={onBackToDashboard}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full border border-hairline bg-surface text-ink hover:border-hairline-strong text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>All Clients</span>
              </button>
              <span className="hidden md:inline font-display text-[17px] font-semibold tracking-[-0.02em] text-ink pl-2 truncate">
                Mishraj Mannage
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <CurrencySelect value={currency} onChange={onCurrencyChange} />
              <button
                type="button"
                onClick={() => setQuickModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-ink text-canvas hover:opacity-90 active:scale-[0.98] text-xs font-medium transition-all cursor-pointer whitespace-nowrap shadow-sm shrink-0"
              >
                <Plus className="w-3.5 h-3.5 text-gold-bright" strokeWidth={2.25} />
                <span className="sm:hidden">New Deal</span>
                <span className="hidden sm:inline">Add Deal for Client</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 flex flex-col gap-6">
        {clientNames.length === 0 ? (
          <div className="bg-surface border border-hairline rounded-[20px] shadow-bento p-12 text-center">
            <p className="font-display text-xl font-semibold text-ink">
              No clients found yet
            </p>
            <p className="text-sm text-ink-muted mt-1">
              Return to the dashboard to log your first accepted deal.
            </p>
          </div>
        ) : (
          <>
            {/* Client Profile Card */}
            <section
              aria-label="Client profile"
              className="bg-surface border border-hairline rounded-[20px] shadow-bento p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6"
            >
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-ink text-canvas flex items-center justify-center font-display text-base sm:text-lg font-semibold tracking-tight shrink-0 shadow-sm">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h1 className="font-display text-xl sm:text-3xl font-semibold tracking-[-0.02em] text-ink truncate">
                    {currentClient}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted mt-1">
                    <span className="truncate max-w-full">{contact}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-olive font-medium whitespace-nowrap">
                      {clientDeals.length} Accepted Deal
                      {clientDeals.length === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
                <label className="flex items-center gap-2 min-w-0 flex-1 sm:flex-initial">
                  <span className="text-xs font-medium text-ink-muted shrink-0">
                    Client:
                  </span>
                  <select
                    value={currentClient}
                    onChange={(e) => {
                      const nextClient = e.target.value;
                      onSelectClient(nextClient);
                      const first = deals.find((d) => d.client === nextClient);
                      setSelectedDealId(first ? first.id : null);
                      setConfirmDeleteClient(false);
                      setConfirmDeleteDealId(null);
                    }}
                    className="min-w-0 max-w-full flex-1 sm:flex-initial rounded-full border border-hairline bg-canvas px-3 sm:px-3.5 py-1.5 text-xs font-medium text-ink focus:border-hairline-strong focus:outline-none cursor-pointer truncate"
                  >
                    {clientNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  onClick={handleCopyStatement}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-hairline bg-surface text-ink hover:border-hairline-strong text-xs font-medium transition-colors cursor-pointer shrink-0"
                >
                  <Copy className="w-3.5 h-3.5 text-gold" strokeWidth={1.75} />
                  <span>{copiedStatement ? 'Copied' : 'Copy Statement'}</span>
                </button>

                {confirmDeleteClient ? (
                  <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteClient(false);
                        onDeleteClient(currentClient);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-danger text-white dark:text-canvas text-xs font-medium hover:opacity-90 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>
                        Confirm Delete ({clientDeals.length} deal
                        {clientDeals.length === 1 ? '' : 's'})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteClient(false)}
                      className="px-2.5 py-1.5 rounded-full text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteClient(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-hairline bg-surface text-danger hover:border-danger/40 hover:bg-danger-soft text-xs font-medium transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Delete Client</span>
                  </button>
                )}
              </div>
            </section>

            {/* 3 Client Lifetime Bento KPIs */}
            <section
              aria-label="Client lifetime totals"
              className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-5 items-stretch"
            >
              <article className="bg-surface border border-hairline rounded-[20px] shadow-bento p-4 sm:p-6 flex flex-col justify-between gap-2 sm:gap-3">
                <span className="text-xs font-medium text-ink-muted">
                  Lifetime Deal Value
                </span>
                <div>
                  <p className="font-display text-2xl sm:text-3xl font-semibold text-ink tabular-nums tracking-[-0.03em]">
                    {formatCurrency(totalVal, currency)}
                  </p>
                  <p className="text-xs text-ink-muted mt-1">
                    Across {clientDeals.length} accepted deal
                    {clientDeals.length === 1 ? '' : 's'}
                  </p>
                </div>
              </article>

              <article className="bg-surface border border-hairline rounded-[20px] shadow-bento p-4 sm:p-6 flex flex-col justify-between gap-2 sm:gap-3">
                <span className="text-xs font-medium text-olive">
                  Total Settled
                </span>
                <div>
                  <p className="font-display text-2xl sm:text-3xl font-semibold text-olive tabular-nums tracking-[-0.03em]">
                    {formatCurrency(totalPaid, currency)}
                  </p>
                  <p className="text-xs text-olive mt-1 tabular-nums">
                    {pctCollected}% collected
                  </p>
                </div>
              </article>

              <article className="bg-surface border border-hairline rounded-[20px] shadow-bento p-4 sm:p-6 flex flex-col justify-between gap-2 sm:gap-3">
                <span className="text-xs font-medium text-gold">
                  Outstanding Balance
                </span>
                <div>
                  <p className="font-display text-2xl sm:text-3xl font-semibold text-ink tabular-nums tracking-[-0.03em]">
                    {formatCurrency(balance, currency)}
                  </p>
                  <p className="text-xs text-gold mt-1">
                    Remaining across deals
                  </p>
                </div>
              </article>
            </section>

            {/* Deals History + Inspector */}
            <section
              aria-label="Deals history and inspector"
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              <div className="lg:col-span-7 flex flex-col gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
                    Accepted Deals History
                  </h2>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Select any engagement below to inspect deliverables or record payments.
                  </p>
                </div>

                <div className="hidden md:block bg-surface border border-hairline rounded-[20px] shadow-bento overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-canvas/70 border-b border-hairline">
                        <tr>
                          <th
                            scope="col"
                            className="py-3 px-5 text-ink-muted font-medium text-[11px] tracking-wider uppercase"
                          >
                            Engagement
                          </th>
                          <th
                            scope="col"
                            className="py-3 px-4 text-ink-muted font-medium text-[11px] tracking-wider uppercase"
                          >
                            Type
                          </th>
                          <th
                            scope="col"
                            className="py-3 px-4 text-ink-muted font-medium text-[11px] tracking-wider uppercase text-right"
                          >
                            Settled / Total
                          </th>
                          <th
                            scope="col"
                            className="py-3 px-5 text-ink-muted font-medium text-[11px] tracking-wider uppercase"
                          >
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-hairline">
                        {clientDeals.map((d) => {
                          const isSelected = activeDeal?.id === d.id;
                          return (
                            <tr
                              key={d.id}
                              onClick={() => setSelectedDealId(d.id)}
                              className={`cursor-pointer transition-colors duration-150 ${
                                isSelected ? 'bg-canvas/80' : 'hover:bg-canvas/50'
                              }`}
                            >
                              <td className="py-4 px-5">
                                <div className="font-medium text-sm text-ink">
                                  {d.title}
                                </div>
                                <div className="text-xs text-ink-muted mt-0.5">
                                  {d.acceptedDate || ''}
                                  {d.dueDate ? ` · Due ${d.dueDate}` : ''}
                                </div>
                              </td>
                              <td className="py-4 px-4">
                                <span className="text-[13px] text-ink-secondary">
                                  {d.category}
                                </span>
                              </td>
                              <td className="py-4 px-4 text-right">
                                <span className="font-mono text-[13px] font-medium text-ink tabular-nums">
                                  {formatCurrency(d.paid, currency)}
                                </span>
                                <span className="font-mono text-xs text-ink-muted tabular-nums">
                                  {' '}
                                  / {formatCurrency(d.total, currency)}
                                </span>
                              </td>
                              <td className="py-4 px-5">
                                <StatusBadge status={computeDealStatus(d)} />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="md:hidden flex flex-col gap-2.5">
                  {clientDeals.map((d) => {
                    const isSelected = activeDeal?.id === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setSelectedDealId(d.id)}
                        className={`text-left bg-surface border rounded-[16px] shadow-bento p-4 flex flex-col gap-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-gold-border bg-gold-soft/30'
                            : 'border-hairline'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-medium text-sm text-ink">
                            {d.title}
                          </span>
                          <span className="font-mono text-xs font-semibold text-ink tabular-nums shrink-0">
                            {formatCurrency(d.total, currency)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-ink-muted">
                            {d.category} · Paid {formatCurrency(d.paid, currency)}
                          </span>
                          <StatusBadge status={computeDealStatus(d)} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeDeal && (
                <aside className="lg:col-span-5 bg-surface border border-hairline rounded-[20px] shadow-bento p-6 flex flex-col gap-5">
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-hairline">
                    <div>
                      <span className="font-mono text-[11px] uppercase tracking-wider text-gold">
                        {activeDeal.id} · {activeDeal.category}
                      </span>
                      <h3 className="font-display text-xl font-semibold tracking-tight text-ink mt-0.5">
                        {activeDeal.title}
                      </h3>
                      <p className="text-xs text-ink-muted mt-0.5">
                        Accepted {activeDeal.acceptedDate || '—'}
                        {activeDeal.dueDate ? ` · Due ${activeDeal.dueDate}` : ''}
                      </p>
                    </div>
                    <StatusBadge status={computeDealStatus(activeDeal)} />
                  </div>

                  <div className="bg-canvas rounded-2xl p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-ink-muted">
                        Payment Progress
                      </span>
                      <span className="font-mono text-xs font-medium text-ink tabular-nums">
                        {formatCurrency(inspPaid, currency)} /{' '}
                        {formatCurrency(inspTotal, currency)}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-surface-muted overflow-hidden">
                      <div
                        className="h-full bg-olive rounded-full transition-all duration-300"
                        style={{ width: `${inspPct}%` }}
                      />
                    </div>
                    {getDealBalance(activeDeal) > 0 && (
                      <>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={inspPaymentInput}
                            onChange={(e) => setInspPaymentInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleInspectorPayment();
                              }
                            }}
                            placeholder={`Amount (${cfg.symbol.trim()})`}
                            className="flex-1 min-w-[110px] rounded-xl border border-hairline bg-surface px-3 py-2 font-mono text-xs text-ink focus:border-hairline-strong focus:outline-none"
                          />
                          <select
                            aria-label="Payment method"
                            value={inspPaymentMethod}
                            onChange={(e) =>
                              setInspPaymentMethod(e.target.value as PaymentMethod)
                            }
                            className="rounded-xl border border-hairline bg-surface px-2.5 py-2 text-xs text-ink focus:border-hairline-strong focus:outline-none cursor-pointer"
                          >
                            {PAYMENT_METHODS.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={handleInspectorPayment}
                            className="px-4 py-2 rounded-full bg-olive text-white dark:text-canvas text-xs font-medium hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                          >
                            Record
                          </button>
                        </div>
                        <input
                          type="text"
                          value={inspPaymentNote}
                          onChange={(e) => setInspPaymentNote(e.target.value)}
                          placeholder="Optional reference note..."
                          className="w-full rounded-xl border border-hairline bg-surface px-3 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-hairline-strong focus:outline-none"
                        />
                      </>
                    )}

                    {getDealPayments(activeDeal).length > 0 && (
                      <div className="pt-2.5 border-t border-hairline flex flex-col gap-1.5">
                        <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                          Payment History
                        </span>
                        {getDealPayments(activeDeal).map((entry) => (
                          <div
                            key={entry.id}
                            className="flex items-baseline justify-between gap-2 text-xs py-0.5"
                          >
                            <div className="min-w-0">
                              <span className="font-mono text-[11px] text-ink-muted">
                                {entry.date || '—'}
                              </span>
                              <span className="font-medium text-ink-secondary ml-2">
                                {entry.method}
                              </span>
                              {entry.note && (
                                <span className="text-ink-muted ml-1.5">
                                  · {entry.note}
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-xs font-medium text-olive tabular-nums shrink-0">
                              +{formatCurrency(entry.amount, currency)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-medium text-ink-muted">
                        Deliverables
                      </h4>
                      <span className="font-mono text-xs text-ink-secondary tabular-nums">
                        {inspDoneCount}/{inspDeliverables.length}
                      </span>
                    </div>
                    <div className="flex flex-col gap-2">
                      {inspDeliverables.length === 0 ? (
                        <p className="text-xs text-ink-muted">
                          No deliverables listed yet.
                        </p>
                      ) : (
                        inspDeliverables.map((item, idx) => (
                          <div
                            key={`${idx}-${item.text}`}
                            className="group flex items-center justify-between gap-2 p-3 rounded-xl bg-canvas hover:bg-surface-muted/70 transition-colors"
                          >
                            <label className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={item.done}
                                onChange={(e) =>
                                  onToggleDeliverable(
                                    activeDeal.id,
                                    idx,
                                    e.target.checked
                                  )
                                }
                                className="rounded border-hairline-strong text-olive accent-olive focus:ring-0 shrink-0"
                              />
                              <span
                                className={`text-[13px] break-words ${
                                  item.done
                                    ? 'line-through text-ink-muted'
                                    : 'text-ink'
                                }`}
                              >
                                {item.text}
                              </span>
                            </label>
                            <button
                              type="button"
                              onClick={() => onRemoveDeliverable(activeDeal.id, idx)}
                              aria-label={`Remove ${item.text}`}
                              className="opacity-60 sm:opacity-0 sm:group-hover:opacity-100 p-1 rounded-full text-ink-muted hover:text-danger transition-all cursor-pointer shrink-0"
                            >
                              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                          </div>
                        ))
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={inspNewMilestone}
                          onChange={(e) => setInspNewMilestone(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleInspectorAddMilestone();
                            }
                          }}
                          placeholder="+ Add milestone..."
                          aria-label="Add deliverable milestone"
                          className="flex-1 rounded-xl border border-hairline bg-canvas px-3 py-2 text-xs text-ink placeholder:text-ink-muted focus:bg-surface focus:border-hairline-strong focus:outline-none transition-colors"
                        />
                        <button
                          type="button"
                          onClick={handleInspectorAddMilestone}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-hairline bg-surface hover:border-hairline-strong text-xs font-medium text-ink transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <h4 className="text-xs font-medium text-ink-muted">
                      Terms &amp; Notes
                    </h4>
                    <p className="text-[13px] text-ink-secondary bg-canvas rounded-2xl p-4 leading-relaxed">
                      {activeDeal.notes || 'No terms or notes recorded.'}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2">
                    {confirmDeleteDealId === activeDeal.id ? (
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="text-xs font-medium text-danger">
                          Delete this deal?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDealId(null)}
                            className="px-3 py-1.5 rounded-full border border-hairline bg-canvas text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const idToDelete = activeDeal.id;
                              setConfirmDeleteDealId(null);
                              onDeleteDeal(idToDelete);
                            }}
                            className="px-3.5 py-1.5 rounded-full bg-danger text-white dark:text-canvas text-xs font-medium hover:opacity-90 cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center gap-2">
                          {getDealBalance(activeDeal) > 0 && (
                            <button
                              type="button"
                              onClick={handleCopyInspectorReminder}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-hairline bg-canvas hover:border-hairline-strong text-xs font-medium text-ink transition-colors cursor-pointer"
                            >
                              {copiedInspReminder ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-olive" strokeWidth={2} />
                                  <span className="text-olive">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5 text-gold" strokeWidth={1.75} />
                                  <span>Reminder</span>
                                </>
                              )}
                            </button>
                          )}
                          {activeDeal.category === 'Retainer' && (
                            <button
                              type="button"
                              onClick={() => {
                                const created = onRenewRetainer(activeDeal.id);
                                if (created) setSelectedDealId(created.id);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-gold-border bg-gold-soft text-gold hover:opacity-85 text-xs font-medium transition-opacity cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                              <span>Renew Cycle</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDealId(activeDeal.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-hairline bg-canvas text-danger hover:border-danger/40 hover:bg-danger-soft text-xs font-medium transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Delete Deal</span>
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenReceipt(activeDeal.id)}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-ink text-canvas hover:opacity-90 active:scale-[0.98] text-xs font-medium transition-all cursor-pointer"
                        >
                          <Receipt className="w-3.5 h-3.5 text-gold-bright" strokeWidth={1.75} />
                          <span>Generate Receipt / Invoice</span>
                        </button>
                      </>
                    )}
                  </div>
                </aside>
              )}
            </section>
          </>
        )}
      </main>

      {/* Quick Add Deal Sheet */}
      {quickModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/25 backdrop-blur-md flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickModalOpen(false);
          }}
        >
          <div className="bg-surface border border-hairline rounded-[24px] shadow-sheet w-full max-w-lg max-h-[92dvh] overflow-y-auto p-5 sm:p-7 flex flex-col gap-5 my-auto">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-hairline">
              <h2
                id="quick-modal-title"
                className="font-display text-xl font-semibold tracking-tight text-ink"
              >
                New Deal for {currentClient}
              </h2>
              <button
                type="button"
                onClick={() => setQuickModalOpen(false)}
                aria-label="Close modal"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-canvas text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleQuickDealSubmit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-ink">
                  Deal / Project Title *
                </span>
                <input
                  type="text"
                  required
                  value={qmTitle}
                  onChange={(e) => setQmTitle(e.target.value)}
                  placeholder="e.g., Phase 2 Mobile App"
                  className="w-full rounded-xl border border-transparent bg-canvas px-3.5 py-2.5 text-sm text-ink focus:bg-surface focus:border-hairline-strong focus:outline-none transition-colors"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-ink">Category</span>
                  <select
                    value={qmCat}
                    onChange={(e) => setQmCat(e.target.value as DealCategory)}
                    className="w-full rounded-xl border border-transparent bg-canvas px-3 py-2.5 text-sm text-ink focus:bg-surface focus:border-hairline-strong focus:outline-none"
                  >
                    <option value="Website">Website</option>
                    <option value="Product">Product</option>
                    <option value="Service">Service</option>
                    <option value="Retainer">Retainer</option>
                    <option value="Other">Other</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-ink">
                    Total ({cfg.symbol.trim()}) *
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={qmTotal}
                    onChange={(e) => setQmTotal(e.target.value)}
                    placeholder="45000"
                    className="w-full rounded-xl border border-transparent bg-canvas px-3 py-2.5 font-mono text-sm text-ink focus:bg-surface focus:border-hairline-strong focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-ink">
                    Paid ({cfg.symbol.trim()})
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={qmPaid}
                    onChange={(e) => setQmPaid(e.target.value)}
                    className="w-full rounded-xl border border-transparent bg-canvas px-3 py-2.5 font-mono text-sm text-ink focus:bg-surface focus:border-hairline-strong focus:outline-none"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-ink">Notes</span>
                <textarea
                  rows={2}
                  value={qmNotes}
                  onChange={(e) => setQmNotes(e.target.value)}
                  placeholder="Payment schedule or scope notes..."
                  className="w-full rounded-xl border border-transparent bg-canvas px-3.5 py-2.5 text-sm text-ink focus:bg-surface focus:border-hairline-strong focus:outline-none"
                />
              </label>

              <div className="pt-3 border-t border-hairline flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setQuickModalOpen(false)}
                  className="px-4 py-2 rounded-full border border-hairline text-ink text-xs font-medium hover:border-hairline-strong cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-ink text-canvas text-xs font-medium hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
                >
                  Save Deal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
