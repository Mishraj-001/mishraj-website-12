import { useState } from 'react';
import { CurrencyCode, Deal } from '../types';
import { formatCurrency } from '../utils/currency';

interface MonthlyRevenueChartProps {
  deals: Deal[];
  currency: CurrencyCode;
  activeMonth?: string | null;
  onSelectMonth?: (ym: string) => void;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatMonthLabel(ym: string): string {
  const parts = ym.split('-');
  const mIdx = parseInt(parts[1], 10) - 1;
  return `${MONTH_NAMES[mIdx] || ym} '${parts[0] ? parts[0].slice(2) : ''}`;
}

export function MonthlyRevenueChart({
  deals,
  currency,
  activeMonth,
  onSelectMonth,
}: MonthlyRevenueChartProps) {
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const monthMap: Record<string, { paid: number; remaining: number; count: number }> = {};

  deals.forEach((d) => {
    const dt = (d.acceptedDate || '2026-12').slice(0, 7);
    if (!monthMap[dt]) monthMap[dt] = { paid: 0, remaining: 0, count: 0 };
    const paid = Number(d.paid) || 0;
    const rem = Math.max(0, (Number(d.total) || 0) - paid);
    monthMap[dt].paid += paid;
    monthMap[dt].remaining += rem;
    monthMap[dt].count += 1;
  });

  const keys = Object.keys(monthMap).sort();

  if (keys.length === 0) {
    return (
      <p className="text-sm text-ink-muted py-12 text-center">
        Log your first accepted deal to see monthly revenue trends.
      </p>
    );
  }

  const maxVal = Math.max(
    1000,
    ...keys.map((k) => monthMap[k].paid + monthMap[k].remaining)
  );
  const chartH = 196;
  const barW = 40;
  const gap = 40;
  const padLeft = 68;
  const svgW = Math.max(460, padLeft + keys.length * (barW + gap) + 20);

  const inspectedMonth = hoveredMonth && monthMap[hoveredMonth] ? hoveredMonth : null;

  return (
    <div className="relative w-full">
      {inspectedMonth ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-canvas border border-hairline text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-ink">
              {formatMonthLabel(inspectedMonth)}
            </span>
            <span className="text-ink-muted">
              · {monthMap[inspectedMonth].count} deal
              {monthMap[inspectedMonth].count === 1 ? '' : 's'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
            <span className="text-olive">
              Collected {formatCurrency(monthMap[inspectedMonth].paid, currency)}
            </span>
            <span className="text-gold">
              Remaining {formatCurrency(monthMap[inspectedMonth].remaining, currency)}
            </span>
            <span className="font-medium text-ink">
              Total{' '}
              {formatCurrency(
                monthMap[inspectedMonth].paid + monthMap[inspectedMonth].remaining,
                currency
              )}
            </span>
          </div>
        </div>
      ) : (
        <div className="mb-3 px-1 text-[11px] text-ink-muted">
          Hover a bar for breakdown · Click any month to inspect its deals
        </div>
      )}

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${svgW} ${chartH + 30}`}
          className="w-full h-44 sm:h-56"
          role="img"
          aria-label="Monthly collected and remaining revenue chart"
        >
          {[0, 0.5, 1].map((ratio) => {
            const y = chartH - ratio * (chartH - 24);
            const label = formatCurrency(Math.round(maxVal * ratio), currency);
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgW}
                  y2={y}
                  stroke={
                    ratio === 0
                      ? 'var(--theme-hairline-strong)'
                      : 'var(--theme-hairline)'
                  }
                  strokeDasharray={ratio === 0 ? undefined : '3 3'}
                />
                <text
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  fill="var(--theme-ink-muted)"
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {label}
                </text>
              </g>
            );
          })}

          {keys.map((k, idx) => {
            const x = padLeft + 18 + idx * (barW + gap);
            const paidH = (monthMap[k].paid / maxVal) * (chartH - 24);
            const remH = (monthMap[k].remaining / maxVal) * (chartH - 24);
            const yPaid = chartH - paidH;
            const yRem = yPaid - remH;
            const isHovered = hoveredMonth === k;
            const isSelected = activeMonth === k;

            return (
              <g
                key={k}
                role={onSelectMonth ? 'button' : undefined}
                tabIndex={onSelectMonth ? 0 : undefined}
                aria-label={`${formatMonthLabel(k)}: ${formatCurrency(monthMap[k].paid, currency)} collected, ${formatCurrency(monthMap[k].remaining, currency)} remaining. Click to view deals.`}
                onMouseEnter={() => setHoveredMonth(k)}
                onMouseLeave={() => setHoveredMonth(null)}
                onFocus={() => setHoveredMonth(k)}
                onBlur={() => setHoveredMonth(null)}
                onClick={() => onSelectMonth?.(k)}
                onKeyDown={(e) => {
                  if (onSelectMonth && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onSelectMonth(k);
                  }
                }}
                className={onSelectMonth ? 'cursor-pointer focus:outline-none' : undefined}
              >
                <rect
                  x={x - 8}
                  y={8}
                  width={barW + 16}
                  height={chartH - 8}
                  rx="10"
                  fill="var(--theme-ink)"
                  fillOpacity={isHovered || isSelected ? 0.045 : 0}
                />
                {remH > 0 && (
                  <rect
                    x={x}
                    y={yRem}
                    width={barW}
                    height={remH}
                    rx="6"
                    fill="var(--theme-gold-bright)"
                    fillOpacity={isHovered ? 0.45 : 0.3}
                  />
                )}
                {paidH > 0 && (
                  <rect
                    x={x}
                    y={yPaid}
                    width={barW}
                    height={paidH}
                    rx="6"
                    fill="var(--theme-olive)"
                    fillOpacity={isHovered ? 1 : 0.92}
                  />
                )}
                <text
                  x={x + barW / 2}
                  y={chartH + 20}
                  textAnchor="middle"
                  fill={isHovered || isSelected ? 'var(--theme-ink)' : 'var(--theme-ink-secondary)'}
                  fontSize="11.5"
                  fontWeight={isHovered || isSelected ? '600' : '500'}
                  fontFamily="-apple-system, BlinkMacSystemFont, Plus Jakarta Sans, sans-serif"
                >
                  {formatMonthLabel(k)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
