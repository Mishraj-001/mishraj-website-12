import { Check, Copy, Plus, Receipt, RefreshCw, User, X } from 'lucide-react';
import { useState } from 'react';
import { CurrencyCode, Deal, PaymentMethod } from '../types';
import {
  CURRENCIES,
  buildPaymentReminder,
  formatCurrency,
  formatDaysUntilDue,
  getDealBalance,
  getDealPayments,
} from '../utils/currency';

interface DealDetailDrawerProps {
  deal: Deal | null;
  currency: CurrencyCode;
  onClose: () => void;
  onRecordPayment: (
    dealId: string,
    amount: number,
    method?: PaymentMethod,
    note?: string
  ) => void;
  onToggleDeliverable: (dealId: string, index: number, done: boolean) => void;
  onAddDeliverable: (dealId: string, text: string) => void;
  onRemoveDeliverable: (dealId: string, index: number) => void;
  onRenewRetainer?: (dealId: string) => void;
  onDeleteDeal: (dealId: string) => void;
  onEditDeal: (deal: Deal) => void;
  onOpenReceipt: (dealId: string) => void;
  onOpenClientHistory: (clientName: string) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'NEFT', 'Card', 'Cash', 'Wire'];

export function DealDetailDrawer({
  deal,
  currency,
  onClose,
  onRecordPayment,
  onToggleDeliverable,
  onAddDeliverable,
  onRemoveDeliverable,
  onRenewRetainer,
  onDeleteDeal,
  onEditDeal,
  onOpenReceipt,
  onOpenClientHistory,
}: DealDetailDrawerProps) {
  const [paymentInput, setPaymentInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [paymentNote, setPaymentNote] = useState('');
  const [newMilestone, setNewMilestone] = useState('');
  const [copiedReminder, setCopiedReminder] = useState(false);
  const [renewed, setRenewed] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  if (!deal) return null;

  const cfg = CURRENCIES[currency] || CURRENCIES.INR;
  const total = Number(deal.total) || 0;
  const paid = Number(deal.paid) || 0;
  const balance = getDealBalance(deal);
  const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;
  const deliverables = deal.deliverables || [];
  const doneCount = deliverables.filter((x) => x.done).length;
  const payments = getDealPayments(deal);
  const urgency = balance > 0 ? formatDaysUntilDue(deal.dueDate) : null;

  function handleAddPayment() {
    if (!deal) return;
    const raw = parseFloat(paymentInput);
    if (!raw || raw <= 0) return;
    onRecordPayment(deal.id, raw, paymentMethod, paymentNote);
    setPaymentInput('');
    setPaymentNote('');
  }

  function handleAddMilestone() {
    if (!deal || !newMilestone.trim()) return;
    onAddDeliverable(deal.id, newMilestone);
    setNewMilestone('');
  }

  function handleCopyReminder() {
    if (!deal) return;
    const msg = buildPaymentReminder(deal, currency);
    try {
      if (navigator.clipboard) navigator.clipboard.writeText(msg);
    } catch {
      // ignore
    }
    setCopiedReminder(true);
    window.setTimeout(() => setCopiedReminder(false), 1800);
  }

  function handleRenew() {
    if (!deal || !onRenewRetainer) return;
    onRenewRetainer(deal.id);
    setRenewed(true);
    window.setTimeout(() => setRenewed(false), 1800);
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-deal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="bg-surface border-l border-hairline shadow-sheet w-full max-w-md h-full max-h-screen overflow-y-auto p-5 sm:p-7 flex flex-col justify-between gap-6">
        <div className="flex flex-col gap-6">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-hairline">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-[11px] font-medium uppercase tracking-wider text-gold">
                  {deal.id} · {deal.category}
                </span>
                {urgency && (
                  <span
                    className={`text-[11px] font-medium ${
                      urgency.isOverdue
                        ? 'text-danger'
                        : urgency.isDueSoon
                          ? 'text-gold'
                          : 'text-ink-muted'
                    }`}
                  >
                    · {urgency.label}
                  </span>
                )}
              </div>
              <h2
                id="drawer-deal-title"
                className="font-display text-xl font-semibold tracking-tight text-ink leading-snug"
              >
                {deal.title}
              </h2>
              <p className="text-xs text-ink-secondary mt-1">
                <button
                  type="button"
                  onClick={() => onOpenClientHistory(deal.client)}
                  className="font-medium text-ink hover:text-gold transition-colors cursor-pointer"
                >
                  {deal.client}
                </button>
                {deal.contact ? ` · ${deal.contact}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-canvas text-ink-muted hover:text-ink transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>

          {/* Payment Progress & Recorder */}
          <section className="bg-canvas rounded-2xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-ink-muted">
                Payment Progress
              </span>
              <span className="font-mono text-xs font-medium text-ink tabular-nums">
                {formatCurrency(paid, currency)} / {formatCurrency(total, currency)}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-surface-muted overflow-hidden">
              <div
                className="h-full bg-olive rounded-full transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>

            {balance > 0 && (
              <>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={paymentInput}
                    onChange={(e) => setPaymentInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddPayment();
                      }
                    }}
                    placeholder={`Amount (${cfg.symbol.trim()})`}
                    className="flex-1 min-w-[110px] rounded-xl border border-hairline bg-surface px-3 py-2 font-mono text-xs text-ink focus:border-hairline-strong focus:outline-none"
                  />
                  <select
                    aria-label="Payment method"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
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
                    onClick={handleAddPayment}
                    className="px-4 py-2 rounded-full bg-olive text-white dark:text-canvas text-xs font-medium hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                  >
                    Record
                  </button>
                </div>
                <input
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="Optional reference note (e.g., Final launch installment)"
                  className="w-full rounded-xl border border-hairline bg-surface px-3 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-hairline-strong focus:outline-none"
                />
              </>
            )}

            {/* Timestamped Payment History */}
            {payments.length > 0 && (
              <div className="pt-2.5 border-t border-hairline flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    Payment History
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                    {payments.length} entr{payments.length === 1 ? 'y' : 'ies'}
                  </span>
                </div>
                <ul className="flex flex-col gap-1.5">
                  {payments.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-baseline justify-between gap-2 text-xs py-1"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] text-ink-muted">
                          {entry.date || '—'}
                        </span>
                        <span className="text-ink-secondary font-medium ml-2">
                          {entry.method}
                        </span>
                        {entry.note && (
                          <span className="text-ink-muted ml-1.5 truncate">
                            · {entry.note}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs font-medium text-olive tabular-nums shrink-0">
                        +{formatCurrency(entry.amount, currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Live Deliverables */}
          <section className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium text-ink-muted">
                Deliverables
              </h3>
              <span className="font-mono text-xs text-ink-secondary tabular-nums">
                {doneCount}/{deliverables.length}
              </span>
            </div>
            <div className="flex flex-col gap-2">
              {deliverables.length === 0 ? (
                <p className="text-xs text-ink-muted">No deliverables listed yet.</p>
              ) : (
                deliverables.map((item, idx) => (
                  <div
                    key={`${idx}-${item.text}`}
                    className="group flex items-center justify-between gap-2 p-3 rounded-xl bg-canvas hover:bg-surface-muted/70 transition-colors"
                  >
                    <label className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={(e) =>
                          onToggleDeliverable(deal.id, idx, e.target.checked)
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
                      onClick={() => onRemoveDeliverable(deal.id, idx)}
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
                  value={newMilestone}
                  onChange={(e) => setNewMilestone(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddMilestone();
                    }
                  }}
                  placeholder="+ Add milestone..."
                  aria-label="Add deliverable milestone"
                  className="flex-1 rounded-xl border border-hairline bg-canvas px-3 py-2 text-xs text-ink placeholder:text-ink-muted focus:bg-surface focus:border-hairline-strong focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={handleAddMilestone}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-hairline bg-surface hover:border-hairline-strong text-xs font-medium text-ink transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-medium text-ink-muted">
              Deal Terms &amp; Notes
            </h3>
            <p className="text-[13px] text-ink-secondary bg-canvas rounded-2xl p-4 leading-relaxed">
              {deal.notes || 'No terms or notes recorded.'}
            </p>
          </section>

          {(balance > 0 || deal.category === 'Retainer') && (
            <div className="flex flex-wrap items-center gap-2">
              {balance > 0 && (
                <button
                  type="button"
                  onClick={handleCopyReminder}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-hairline bg-canvas hover:border-hairline-strong text-xs font-medium text-ink transition-colors cursor-pointer"
                >
                  {copiedReminder ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-olive" strokeWidth={2} />
                      <span className="text-olive">Reminder Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-gold" strokeWidth={1.75} />
                      <span>Copy Payment Reminder</span>
                    </>
                  )}
                </button>
              )}
              {deal.category === 'Retainer' && onRenewRetainer && (
                <button
                  type="button"
                  onClick={handleRenew}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-gold-border bg-gold-soft text-gold hover:opacity-85 text-xs font-medium transition-opacity cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{renewed ? 'Next Cycle Created' : 'Renew 30-Day Cycle'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        <footer className="pt-4 pb-2 sm:pb-0 border-t border-hairline flex flex-wrap items-center justify-between gap-2">
          {confirmDeleteId === deal.id ? (
            <div className="flex items-center gap-1.5 w-full justify-between">
              <span className="text-xs font-medium text-danger">
                Delete this deal?
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="px-3 py-1.5 rounded-full border border-hairline bg-surface text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteId(null);
                    onDeleteDeal(deal.id);
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-danger text-white dark:text-canvas text-xs font-medium hover:opacity-90 cursor-pointer"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setConfirmDeleteId(deal.id)}
                className="px-3 py-1.5 rounded-full text-danger hover:bg-danger-soft text-xs font-medium transition-colors cursor-pointer"
              >
                Delete
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenClientHistory(deal.client)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-hairline bg-surface text-ink hover:border-hairline-strong text-xs font-medium transition-colors cursor-pointer"
                >
                  <User className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Client</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenReceipt(deal.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-hairline bg-surface text-ink hover:border-hairline-strong text-xs font-medium transition-colors cursor-pointer"
                >
                  <Receipt className="w-3.5 h-3.5 text-gold" strokeWidth={1.75} />
                  <span>Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={() => onEditDeal(deal)}
                  className="px-4 py-1.5 rounded-full bg-ink text-canvas text-xs font-medium hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
                >
                  Edit
                </button>
              </div>
            </>
          )}
        </footer>
      </aside>
    </div>
  );
}
