import { CurrencyCode } from '../types';
import { CURRENCIES } from '../utils/currency';

interface CurrencySelectProps {
  value: CurrencyCode;
  onChange: (next: CurrencyCode) => void;
}

export function CurrencySelect({ value, onChange }: CurrencySelectProps) {
  return (
    <label className="inline-flex items-center rounded-full border border-hairline hover:border-hairline-strong bg-surface px-2.5 sm:px-3.5 py-1.5 text-ink shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-150 shrink-0">
      <span className="sr-only">Display currency</span>
      <select
        aria-label="Currency mode"
        value={value}
        onChange={(e) => onChange(e.target.value as CurrencyCode)}
        className="border-0 bg-transparent p-0 font-mono text-xs font-medium tracking-tight text-ink focus:ring-0 focus:outline-none cursor-pointer"
      >
        {Object.values(CURRENCIES).map((cfg) => (
          <option key={cfg.code} value={cfg.code}>
            {cfg.label}
          </option>
        ))}
      </select>
    </label>
  );
}
