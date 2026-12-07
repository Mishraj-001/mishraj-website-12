import { AlertCircle, ArrowRight, Check, CheckCircle2, Clock, Copy } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CurrencyCode, Deal } from '../types';
import {
  buildPaymentReminder,
  formatCurrency,
  formatDaysUntilDue,
  getDealBalance,
} from '../utils/currency';

interface DueRadarSectionProps {
  deals: Deal[];
  currency: CurrencyCode;
  onSelectDeal: (dealId: string) => void;
  onSelectClient: (clientName: string) => void;
  onViewOutstanding: () => void;
}

export function DueRadarSection({
  deals,
  currency,
  onSelectDeal,
  onSelectClient,
  onViewOutstanding,
}: DueRadarSectionProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const urgentDeals = useMemo(() => {
    return deals
      .map((d) => {
        const balance = getDealBalance(d);
        const urgency = formatDaysUntilDue(d.dueDate);
        return { deal: d, balance, urgency };
      })
      .filter((item) => item.balance > 0 && item.deal.dueDate)
      .sort((a, b) => {
        const da = a.urgency?.diffDays ?? 9999;
        const db = b.urgency?.diffDays ?? 9999;
        return da - db;
      })
      .slice(0, 4);
  }, [deals]);

  function handleCopyReminder(deal: Deal) {
    const msg = buildPaymentReminder(deal, currency);
    try {
      if (navigator.clipboard) navigator.clipboard.writeText(msg);
    } catch {
      // ignore
    }
    setCopiedId(deal.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === deal.id ? null : prev)), 1800);
  }

  return (
    <section aria-label="Due-date and overdue radar" className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight text-ink">
            Due-Date &amp; Collection Radar
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Unpaid balances ordered by urgency — copy a ready-to-send payment reminder in one click.
          </p>
        </div>
        <button
          type="button"
          onClick={onViewOutstanding}
          className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:text-gold transition-colors cursor-pointer"
        >
          <span>Filter outstanding</span>
          <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      </div>

      {urgentDeals.length === 0 ? (
        <div className="bg-surface border border-hairline rounded-[20px] shadow-bento p-5 flex items-center gap-3">
          <span className="w-9 h-9 rounded-full bg-olive-soft border border-olive-border flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4 text-olive" strokeWidth={1.75} />
          </span>
          <div>
            <p className="text-sm font-medium text-ink">All due-dated balances settled</p>
            <p className="text-xs text-ink-muted">
              No overdue or upcoming payment deadlines on the calendar.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {urgentDeals.map(({ deal, balance, urgency }) => {
            const isCopied = copiedId === deal.id;
            const isOverdue = urgency?.isOverdue;
            const isDueSoon = urgency?.isDueSoon;

            return (
              <div
                key={deal.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectDeal(deal.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectDeal(deal.id);
                  }
                }}
                className="group bg-surface border border-hairline hover:border-hairline-strong rounded-[20px] shadow-bento p-4 sm:p-5 flex items-center justify-between gap-3 sm:gap-4 cursor-pointer transition-all duration-150"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs">
                    {isOverdue ? (
                      <span className="inline-flex items-center gap-1 font-medium text-danger">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                        <span>{urgency?.label}</span>
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          isDueSoon ? 'text-gold' : 'text-ink-muted'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                        <span>{urgency?.label || deal.dueDate}</span>
                      </span>
                    )}
                    <span className="text-ink-muted" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-[11px] text-ink-muted">
                      {deal.id}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectClient(deal.client);
                    }}
                    className="mt-1.5 font-semibold text-sm text-ink hover:text-gold transition-colors text-left truncate block max-w-full cursor-pointer"
                  >
                    {deal.client}
                  </button>
                  <p className="text-xs text-ink-muted truncate mt-0.5">{deal.title}</p>
                </div>

                <div className="flex flex-col items-end gap-2 shrink-0">
                  <div className="text-right">
                    <span className="block font-mono text-sm font-semibold text-ink tabular-nums">
                      {formatCurrency(balance, currency)}
                    </span>
                    <span className="block text-[11px] text-ink-muted">due</span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopyReminder(deal);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-hairline bg-canvas hover:border-hairline-strong text-[11px] font-medium text-ink transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3 h-3 text-olive" strokeWidth={2.25} />
                        <span className="text-olive">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 text-gold" strokeWidth={1.75} />
                        <span>Reminder</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
