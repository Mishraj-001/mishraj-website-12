import { CurrencyCode, Deal, DealCategory } from '../types';
import { formatCurrency } from '../utils/currency';

interface CategoryBreakdownProps {
  deals: Deal[];
  currency: CurrencyCode;
  onSelectCategory?: (category: DealCategory) => void;
}

const CATEGORIES: DealCategory[] = ['Website', 'Product', 'Service', 'Retainer', 'Other'];

export function CategoryBreakdown({
  deals,
  currency,
  onSelectCategory,
}: CategoryBreakdownProps) {
  const totalAll = deals.reduce((s, d) => s + (Number(d.total) || 0), 0) || 1;

  const rows = CATEGORIES.map((c) => {
    const matching = deals.filter((d) => d.category === c);
    const sum = matching.reduce((s, d) => s + (Number(d.total) || 0), 0);
    return {
      cat: c,
      sum,
      count: matching.length,
      pct: Math.round((sum / totalAll) * 100),
    };
  }).filter((r) => r.count > 0);

  if (rows.length === 0) {
    return <p className="text-sm text-ink-muted">No deals logged yet.</p>;
  }

  return (
    <div className="flex flex-col gap-3 flex-1 justify-center">
      {rows.map((r, idx) => (
        <button
          key={r.cat}
          type="button"
          onClick={() => onSelectCategory?.(r.cat)}
          className="group flex flex-col gap-2 text-left rounded-xl px-2.5 py-2 -mx-2.5 hover:bg-canvas transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/30"
        >
          <div className="flex items-baseline justify-between gap-2 w-full">
            <span className="text-[13px] font-medium text-ink group-hover:text-gold transition-colors tracking-tight">
              {r.cat}{' '}
              <span className="text-xs text-ink-muted font-normal tabular-nums">
                ({r.count})
              </span>
            </span>
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                {r.pct}%
              </span>
              <span className="font-mono text-xs font-medium text-ink tabular-nums">
                {formatCurrency(r.sum, currency)}
              </span>
            </div>
          </div>
          <div className="w-full h-1.5 rounded-full bg-surface-muted overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                idx === 0
                  ? 'bg-ink'
                  : idx === 1
                    ? 'bg-olive'
                    : idx === 2
                      ? 'bg-gold-bright'
                      : 'bg-ink-muted'
              }`}
              style={{ width: `${r.pct}%` }}
            />
          </div>
        </button>
      ))}
    </div>
  );
}
