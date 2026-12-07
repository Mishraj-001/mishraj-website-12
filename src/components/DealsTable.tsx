import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronRight,
  Download,
  Plus,
  Receipt,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CurrencyCode,
  Deal,
  PaymentMethod,
  SortDirection,
  SortField,
} from '../types';
import {
  CURRENCIES,
  computeDealStatus,
  formatCurrency,
  formatDaysUntilDue,
  fromBaseInr,
  generateCsv,
  getDealBalance,
} from '../utils/currency';
import { StatusBadge } from './StatusBadge';

interface DealsTableProps {
  deals: Deal[];
  currency: CurrencyCode;
  enableSelection?: boolean;
  enableSorting?: boolean;
  onSelectDeal: (dealId: string) => void;
  onSelectClient?: (clientName: string) => void;
  onRecordPayment?: (
    dealId: string,
    amount: number,
    method?: PaymentMethod,
    note?: string
  ) => void;
  onMarkSettled?: (dealIds: string[]) => void;
  onDeleteDeals?: (dealIds: string[]) => void;
  onRenewRetainer?: (dealId: string) => void;
  onOpenReceipt?: (dealId: string) => void;
}

const STATUS_RANK: Record<string, number> = {
  'Balance Due': 0,
  'In Progress': 1,
  'Paid & Delivered': 2,
};

export function DealsTable({
  deals,
  currency,
  enableSelection = false,
  enableSorting = true,
  onSelectDeal,
  onSelectClient,
  onRecordPayment,
  onMarkSettled,
  onDeleteDeals,
  onRenewRetainer,
  onOpenReceipt,
}: DealsTableProps) {
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [confirmSingleDeleteId, setConfirmSingleDeleteId] = useState<string | null>(null);
  const [payingDealId, setPayingDealId] = useState<string | null>(null);
  const [inlinePayValue, setInlinePayValue] = useState('');
  const [renewedDealId, setRenewedDealId] = useState<string | null>(null);

  const cfg = CURRENCIES[currency] || CURRENCIES.INR;

  const sortedDeals = useMemo(() => {
    if (!enableSorting || !sortField) return deals;
    const copy = [...deals];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'client') {
        cmp = (a.client || '').localeCompare(b.client || '');
      } else if (sortField === 'total') {
        cmp = (Number(a.total) || 0) - (Number(b.total) || 0);
      } else if (sortField === 'dueDate') {
        const da = a.dueDate || '9999-12-31';
        const db = b.dueDate || '9999-12-31';
        cmp = da.localeCompare(db);
      } else if (sortField === 'status') {
        const sa = STATUS_RANK[computeDealStatus(a)] ?? 9;
        const sb = STATUS_RANK[computeDealStatus(b)] ?? 9;
        cmp = sa - sb;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [deals, enableSorting, sortField, sortDir]);

  const visibleIdSet = useMemo(
    () => new Set(sortedDeals.map((d) => d.id)),
    [sortedDeals]
  );
  const activeSelectedIds = useMemo(
    () => selectedIds.filter((id) => visibleIdSet.has(id)),
    [selectedIds, visibleIdSet]
  );

  const allSelected =
    sortedDeals.length > 0 && activeSelectedIds.length === sortedDeals.length;

  function toggleSort(field: SortField) {
    if (!enableSorting) return;
    if (sortField !== field) {
      setSortField(field);
      setSortDir(field === 'client' || field === 'dueDate' ? 'asc' : 'desc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortField(null);
    }
  }

  function renderSortIcon(field: SortField) {
    if (!enableSorting) return null;
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 opacity-40" strokeWidth={1.75} />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-gold" strokeWidth={2} />
    ) : (
      <ArrowDown className="w-3 h-3 text-gold" strokeWidth={2} />
    );
  }

  function toggleSelectAll() {
    setConfirmBulkDelete(false);
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(sortedDeals.map((d) => d.id));
    }
  }

  function toggleRowSelection(dealId: string) {
    setConfirmBulkDelete(false);
    setSelectedIds((prev) =>
      prev.includes(dealId)
        ? prev.filter((id) => id !== dealId)
        : [...prev, dealId]
    );
  }

  function handleInlinePayOpen(deal: Deal) {
    const balInDisplay =
      Math.round(fromBaseInr(getDealBalance(deal), currency) * 100) / 100;
    setPayingDealId(deal.id);
    setInlinePayValue(balInDisplay > 0 ? String(balInDisplay) : '');
  }

  function handleInlinePaySubmit(dealId: string) {
    const val = parseFloat(inlinePayValue);
    if (!val || val <= 0) return;
    onRecordPayment?.(dealId, val, 'UPI');
    setPayingDealId(null);
    setInlinePayValue('');
  }

  function handleBulkExportCsv() {
    const selectedDeals = sortedDeals.filter((d) =>
      activeSelectedIds.includes(d.id)
    );
    if (selectedDeals.length === 0) return;
    const csv = generateCsv(selectedDeals, currency);
    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mishraj-selected-deals-${selectedDeals.length}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }

  function handleRenew(dealId: string) {
    onRenewRetainer?.(dealId);
    setRenewedDealId(dealId);
    window.setTimeout(
      () => setRenewedDealId((prev) => (prev === dealId ? null : prev)),
      1800
    );
  }

  if (deals.length === 0) {
    return (
      <div className="bg-surface border border-hairline rounded-[20px] shadow-bento p-12 text-center">
        <p className="font-display text-lg font-semibold text-ink tracking-tight">
          No matching accepted deals
        </p>
        <p className="text-sm text-ink-muted mt-1">
          Clear your search or status filter, or log a new deal.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Bulk Action Bar */}
      {enableSelection && activeSelectedIds.length > 0 && (
        <div className="bg-surface border border-hairline-strong rounded-2xl shadow-bento px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs font-semibold text-ink tabular-nums">
              {activeSelectedIds.length} selected
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedIds([]);
                setConfirmBulkDelete(false);
              }}
              className="text-xs text-ink-muted hover:text-ink transition-colors cursor-pointer"
            >
              Clear
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onMarkSettled && (
              <button
                type="button"
                onClick={() => {
                  onMarkSettled(activeSelectedIds);
                  setSelectedIds([]);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-olive text-white dark:text-canvas text-xs font-medium hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" strokeWidth={2} />
                <span>Mark Settled</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleBulkExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-hairline bg-canvas hover:border-hairline-strong text-xs font-medium text-ink transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Export CSV</span>
            </button>
            {onDeleteDeals && (
              <>
                {confirmBulkDelete ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteDeals(activeSelectedIds);
                        setSelectedIds([]);
                        setConfirmBulkDelete(false);
                      }}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-danger text-white dark:text-canvas text-xs font-medium hover:opacity-90 cursor-pointer"
                    >
                      <span>Confirm Delete ({activeSelectedIds.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmBulkDelete(false)}
                      className="px-2.5 py-1.5 rounded-full text-xs text-ink-muted hover:text-ink cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmBulkDelete(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-hairline text-danger hover:bg-danger-soft text-xs font-medium transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Delete</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Desktop Table */}
      <div className="hidden md:block bg-surface border border-hairline rounded-[20px] shadow-bento overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-canvas/70 border-b border-hairline">
              <tr>
                {enableSelection && (
                  <th scope="col" className="py-3.5 pl-5 pr-2 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all deals"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="rounded border-hairline-strong accent-olive cursor-pointer"
                    />
                  </th>
                )}
                <th
                  scope="col"
                  className={`py-3.5 ${enableSelection ? 'px-3' : 'px-6'} text-ink-muted font-medium text-[11px] tracking-wider uppercase`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSort('client')}
                    disabled={!enableSorting}
                    className="inline-flex items-center gap-1.5 hover:text-ink transition-colors cursor-pointer disabled:cursor-default"
                  >
                    <span>Client &amp; Engagement</span>
                    {renderSortIcon('client')}
                  </button>
                </th>
                <th
                  scope="col"
                  className="py-3.5 px-4 text-ink-muted font-medium text-[11px] tracking-wider uppercase"
                >
                  Offering
                </th>
                <th
                  scope="col"
                  className="py-3.5 px-4 text-ink-muted font-medium text-[11px] tracking-wider uppercase text-right"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort('total')}
                    disabled={!enableSorting}
                    className="inline-flex items-center justify-end gap-1.5 hover:text-ink transition-colors cursor-pointer disabled:cursor-default ml-auto"
                  >
                    <span>Settled / Total</span>
                    {renderSortIcon('total')}
                  </button>
                </th>
                <th
                  scope="col"
                  className="py-3.5 px-4 text-ink-muted font-medium text-[11px] tracking-wider uppercase"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort('dueDate')}
                    disabled={!enableSorting}
                    className="inline-flex items-center gap-1.5 hover:text-ink transition-colors cursor-pointer disabled:cursor-default"
                  >
                    <span>Due</span>
                    {renderSortIcon('dueDate')}
                  </button>
                </th>
                <th
                  scope="col"
                  className="py-3.5 px-4 text-ink-muted font-medium text-[11px] tracking-wider uppercase"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    disabled={!enableSorting}
                    className="inline-flex items-center gap-1.5 hover:text-ink transition-colors cursor-pointer disabled:cursor-default"
                  >
                    <span>Status</span>
                    {renderSortIcon('status')}
                  </button>
                </th>
                <th
                  scope="col"
                  className="py-3.5 pr-6 pl-3 text-ink-muted font-medium text-[11px] tracking-wider uppercase text-right"
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {sortedDeals.map((d) => {
                const status = computeDealStatus(d);
                const balance = getDealBalance(d);
                const doneCount = (d.deliverables || []).filter((x) => x.done).length;
                const totalCount = (d.deliverables || []).length;
                const urgency = balance > 0 ? formatDaysUntilDue(d.dueDate) : null;
                const isSelected = activeSelectedIds.includes(d.id);
                const isPaying = payingDealId === d.id;

                return (
                  <tr
                    key={d.id}
                    onClick={() => onSelectDeal(d.id)}
                    className={`group transition-colors duration-150 cursor-pointer ${
                      isSelected ? 'bg-olive-soft/40' : 'hover:bg-canvas/60'
                    }`}
                  >
                    {enableSelection && (
                      <td
                        className="py-4 pl-5 pr-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select ${d.client} — ${d.title}`}
                          checked={isSelected}
                          onChange={() => toggleRowSelection(d.id)}
                          className="rounded border-hairline-strong accent-olive cursor-pointer"
                        />
                      </td>
                    )}
                    <td className={`py-4 ${enableSelection ? 'px-3' : 'px-6'}`}>
                      <div className="flex items-center gap-1">
                        {onSelectClient ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectClient(d.client);
                            }}
                            className="font-semibold text-[14px] text-ink tracking-tight hover:text-gold transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/30 rounded inline-flex items-center gap-0.5 cursor-pointer"
                          >
                            <span>{d.client}</span>
                            <ChevronRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-60 group-hover:translate-x-0 transition-all" />
                          </button>
                        ) : (
                          <div className="font-semibold text-[14px] text-ink tracking-tight">
                            {d.client}
                          </div>
                        )}
                      </div>
                      <div className="text-xs text-ink-muted mt-0.5">
                        {d.title}{' '}
                        {totalCount > 0 && (
                          <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                            · {doneCount}/{totalCount}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <span className="text-[13px] text-ink-secondary">
                        {d.category}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      <span className="font-mono text-[13px] font-medium text-ink tabular-nums">
                        {formatCurrency(d.paid, currency)}
                      </span>
                      <span className="font-mono text-xs text-ink-muted tabular-nums">
                        {' '}
                        / {formatCurrency(d.total, currency)}
                      </span>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      {urgency ? (
                        <span
                          className={`text-xs font-medium tabular-nums ${
                            urgency.isOverdue
                              ? 'text-danger'
                              : urgency.isDueSoon
                                ? 'text-gold'
                                : 'text-ink-muted'
                          }`}
                        >
                          {urgency.label}
                        </span>
                      ) : (
                        <span className="font-mono text-xs text-ink-muted tabular-nums">
                          {d.dueDate || '—'}
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-4">
                      <StatusBadge status={status} />
                    </td>
                    <td
                      className="py-3.5 pr-6 pl-3 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isPaying ? (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <input
                            type="number"
                            min="1"
                            step="0.01"
                            autoFocus
                            value={inlinePayValue}
                            onChange={(e) => setInlinePayValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleInlinePaySubmit(d.id);
                              } else if (e.key === 'Escape') {
                                setPayingDealId(null);
                              }
                            }}
                            placeholder={cfg.symbol.trim()}
                            aria-label={`Payment amount for ${d.title}`}
                            className="w-24 rounded-lg border border-hairline-strong bg-canvas px-2 py-1 font-mono text-xs text-ink focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleInlinePaySubmit(d.id)}
                            className="px-2.5 py-1 rounded-full bg-olive text-white dark:text-canvas text-[11px] font-medium hover:opacity-90 cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            aria-label="Cancel payment"
                            onClick={() => setPayingDealId(null)}
                            className="p-1 text-ink-muted hover:text-ink cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : confirmSingleDeleteId === d.id && onDeleteDeals ? (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteDeals([d.id]);
                              setConfirmSingleDeleteId(null);
                            }}
                            className="px-2.5 py-1 rounded-full bg-danger text-white dark:text-canvas text-[11px] font-medium hover:opacity-90 cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            aria-label="Cancel delete"
                            onClick={() => setConfirmSingleDeleteId(null)}
                            className="px-2 py-1 rounded-full text-[11px] text-ink-muted hover:text-ink cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {balance > 0 && onRecordPayment && (
                            <button
                              type="button"
                              onClick={() => handleInlinePayOpen(d)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-hairline bg-canvas hover:border-hairline-strong text-[11px] font-medium text-ink transition-colors cursor-pointer"
                            >
                              <Plus className="w-3 h-3 text-olive" strokeWidth={2} />
                              <span>Pay</span>
                            </button>
                          )}
                          {balance > 0 && onMarkSettled && (
                            <button
                              type="button"
                              onClick={() => onMarkSettled([d.id])}
                              title="Mark remaining balance settled"
                              className="px-2.5 py-1 rounded-full border border-olive-border bg-olive-soft text-olive hover:opacity-85 text-[11px] font-medium transition-opacity cursor-pointer"
                            >
                              Settle
                            </button>
                          )}
                          {d.category === 'Retainer' && onRenewRetainer && (
                            <button
                              type="button"
                              onClick={() => handleRenew(d.id)}
                              title="Duplicate retainer for next 30-day cycle"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-gold-border bg-gold-soft text-gold hover:opacity-85 text-[11px] font-medium transition-opacity cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" strokeWidth={1.75} />
                              <span>
                                {renewedDealId === d.id ? 'Renewed' : 'Renew'}
                              </span>
                            </button>
                          )}
                          {onOpenReceipt && (
                            <button
                              type="button"
                              onClick={() => onOpenReceipt(d.id)}
                              aria-label={`Generate receipt for ${d.title}`}
                              title="Generate Receipt"
                              className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-hairline bg-canvas hover:border-hairline-strong text-ink-secondary hover:text-gold transition-colors cursor-pointer"
                            >
                              <Receipt className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                          )}
                          {onDeleteDeals && (
                            <button
                              type="button"
                              onClick={() => setConfirmSingleDeleteId(d.id)}
                              aria-label={`Delete deal ${d.title}`}
                              title="Delete Deal"
                              className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-hairline bg-canvas hover:border-danger/40 hover:bg-danger-soft text-ink-muted hover:text-danger transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Sort Bar */}
      {enableSorting && sortedDeals.length > 1 && (
        <div className="md:hidden flex items-center justify-between gap-2 px-1">
          <span className="text-xs font-medium text-ink-muted">
            {sortedDeals.length} deal{sortedDeals.length === 1 ? '' : 's'}
          </span>
          <label className="inline-flex items-center gap-1.5">
            <span className="text-xs text-ink-muted">Sort:</span>
            <select
              aria-label="Sort deals"
              value={sortField ? `${sortField}:${sortDir}` : 'default'}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'default') {
                  setSortField(null);
                } else {
                  const [f, d] = v.split(':') as [SortField, SortDirection];
                  setSortField(f);
                  setSortDir(d);
                }
              }}
              className="rounded-full border border-hairline bg-surface px-3 py-1 text-xs font-medium text-ink focus:outline-none cursor-pointer"
            >
              <option value="default">Recent first</option>
              <option value="dueDate:asc">Due earliest</option>
              <option value="total:desc">Highest value</option>
              <option value="status:asc">Status urgency</option>
              <option value="client:asc">Client A–Z</option>
            </select>
          </label>
        </div>
      )}

      {/* Mobile Cards */}
      <div className="md:hidden flex flex-col gap-3">
        {sortedDeals.map((d) => {
          const status = computeDealStatus(d);
          const balance = getDealBalance(d);
          const doneCount = (d.deliverables || []).filter((x) => x.done).length;
          const totalCount = (d.deliverables || []).length;
          const urgency = balance > 0 ? formatDaysUntilDue(d.dueDate) : null;
          const isSelected = activeSelectedIds.includes(d.id);
          const isPaying = payingDealId === d.id;
          const hasRowActions =
            (balance > 0 && (onRecordPayment || onMarkSettled)) ||
            (d.category === 'Retainer' && onRenewRetainer) ||
            Boolean(onOpenReceipt) ||
            Boolean(onDeleteDeals);

          return (
            <div
              key={d.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectDeal(d.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectDeal(d.id);
                }
              }}
              className={`bg-surface border rounded-[18px] shadow-bento p-4 flex flex-col gap-3 cursor-pointer active:scale-[0.99] transition-all duration-150 ${
                isSelected ? 'border-olive-border bg-olive-soft/25' : 'border-hairline'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  {enableSelection && (
                    <div
                      className="pt-0.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        aria-label={`Select ${d.client} — ${d.title}`}
                        checked={isSelected}
                        onChange={() => toggleRowSelection(d.id)}
                        className="w-4 h-4 rounded border-hairline-strong accent-olive cursor-pointer"
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    {onSelectClient ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectClient(d.client);
                        }}
                        className="font-semibold text-[15px] text-ink hover:text-gold tracking-tight text-left truncate block max-w-full cursor-pointer"
                      >
                        {d.client}
                      </button>
                    ) : (
                      <h3 className="font-semibold text-[15px] text-ink tracking-tight truncate">
                        {d.client}
                      </h3>
                    )}
                    <p className="text-xs text-ink-muted mt-0.5 line-clamp-1">
                      {d.title}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-mono text-sm font-medium text-ink tabular-nums block">
                    {formatCurrency(d.total, currency)}
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted tabular-nums block">
                    Paid {formatCurrency(d.paid, currency)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-ink-muted">
                  {d.category}
                  {totalCount > 0 ? ` · ${doneCount}/${totalCount} tasks` : ''}
                  {urgency ? (
                    <span
                      className={`ml-1.5 font-medium ${
                        urgency.isOverdue
                          ? 'text-danger'
                          : urgency.isDueSoon
                            ? 'text-gold'
                            : 'text-ink-muted'
                      }`}
                    >
                      · {urgency.label}
                    </span>
                  ) : null}
                </span>
                <StatusBadge status={status} />
              </div>

              {hasRowActions && (
                <div
                  className="pt-2.5 border-t border-hairline flex flex-wrap items-center justify-between gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  {isPaying ? (
                    <div className="flex items-center gap-1.5 w-full">
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        autoFocus
                        value={inlinePayValue}
                        onChange={(e) => setInlinePayValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleInlinePaySubmit(d.id);
                          } else if (e.key === 'Escape') {
                            setPayingDealId(null);
                          }
                        }}
                        placeholder={`Amount (${cfg.symbol.trim()})`}
                        aria-label={`Payment amount for ${d.title}`}
                        className="flex-1 min-w-0 rounded-xl border border-hairline-strong bg-canvas px-3 py-1.5 font-mono text-xs text-ink focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleInlinePaySubmit(d.id)}
                        className="px-3.5 py-1.5 rounded-full bg-olive text-white dark:text-canvas text-xs font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        aria-label="Cancel payment"
                        onClick={() => setPayingDealId(null)}
                        className="p-1.5 text-ink-muted hover:text-ink cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : confirmSingleDeleteId === d.id && onDeleteDeals ? (
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="text-xs font-medium text-danger">
                        Delete this deal?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmSingleDeleteId(null)}
                          className="px-3 py-1 rounded-full border border-hairline bg-canvas text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteDeals([d.id]);
                            setConfirmSingleDeleteId(null);
                          }}
                          className="px-3.5 py-1 rounded-full bg-danger text-white dark:text-canvas text-xs font-medium hover:opacity-90 cursor-pointer"
                        >
                          Confirm
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {balance > 0 && onRecordPayment && (
                          <button
                            type="button"
                            onClick={() => handleInlinePayOpen(d)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-hairline bg-canvas text-xs font-medium text-ink cursor-pointer"
                          >
                            <Plus className="w-3 h-3 text-olive" strokeWidth={2} />
                            <span>Pay</span>
                          </button>
                        )}
                        {balance > 0 && onMarkSettled && (
                          <button
                            type="button"
                            onClick={() => onMarkSettled([d.id])}
                            className="px-3 py-1.5 rounded-full border border-olive-border bg-olive-soft text-olive text-xs font-medium cursor-pointer"
                          >
                            Settle
                          </button>
                        )}
                        {d.category === 'Retainer' && onRenewRetainer && (
                          <button
                            type="button"
                            onClick={() => handleRenew(d.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-gold-border bg-gold-soft text-gold text-xs font-medium cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" strokeWidth={1.75} />
                            <span>
                              {renewedDealId === d.id ? 'Renewed' : 'Renew'}
                            </span>
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 ml-auto">
                        {onOpenReceipt && (
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(d.id)}
                            aria-label={`Generate receipt for ${d.title}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-hairline bg-canvas text-xs font-medium text-ink-secondary hover:text-gold cursor-pointer"
                          >
                            <Receipt className="w-3.5 h-3.5 text-gold" strokeWidth={1.75} />
                            <span>Receipt</span>
                          </button>
                        )}
                        {onDeleteDeals && (
                          <button
                            type="button"
                            onClick={() => setConfirmSingleDeleteId(d.id)}
                            aria-label={`Delete deal ${d.title}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-hairline bg-canvas text-ink-muted hover:text-danger hover:bg-danger-soft transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
