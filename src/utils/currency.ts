import { CurrencyCode, Deal, DealStatus, PaymentEntry } from '../types';

export interface CurrencyConfig {
  code: CurrencyCode;
  label: string;
  symbol: string;
  locale: string;
  rate: number; // Relative to INR
}

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  INR: { code: 'INR', label: 'INR (₹)', symbol: '₹', locale: 'en-IN', rate: 1 },
  USD: { code: 'USD', label: 'USD ($)', symbol: '$', locale: 'en-US', rate: 1 / 84.5 },
  EUR: { code: 'EUR', label: 'EUR (€)', symbol: '€', locale: 'de-DE', rate: 1 / 91.2 },
  GBP: { code: 'GBP', label: 'GBP (£)', symbol: '£', locale: 'en-GB', rate: 1 / 107.0 },
  AED: { code: 'AED', label: 'AED', symbol: 'AED ', locale: 'en-AE', rate: 1 / 23.0 },
};

export function fromBaseInr(inrVal: number, currency: CurrencyCode): number {
  const cfg = CURRENCIES[currency] || CURRENCIES.INR;
  return (Number(inrVal) || 0) * cfg.rate;
}

export function toBaseInr(displayVal: number, currency: CurrencyCode): number {
  const cfg = CURRENCIES[currency] || CURRENCIES.INR;
  return (Number(displayVal) || 0) / cfg.rate;
}

export function formatCurrency(inrVal: number, currency: CurrencyCode): string {
  const cfg = CURRENCIES[currency] || CURRENCIES.INR;
  const converted = fromBaseInr(inrVal, currency);
  const maxDec = currency === 'INR' ? 0 : 2;
  return (
    cfg.symbol +
    converted.toLocaleString(cfg.locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxDec,
    })
  );
}

export function getDealBalance(d: Deal): number {
  return Math.max(0, (Number(d.total) || 0) - (Number(d.paid) || 0));
}

export function getDealPayments(d: Deal): PaymentEntry[] {
  if (Array.isArray(d.payments) && d.payments.length > 0) {
    return d.payments;
  }
  const paid = Number(d.paid) || 0;
  if (paid > 0) {
    return [
      {
        id: `${d.id}-initial`,
        amount: paid,
        date: d.acceptedDate || '',
        method: 'NEFT',
        note: 'Initial recorded settlement',
      },
    ];
  }
  return [];
}

export function computeDealStatus(d: Deal): DealStatus {
  const balance = getDealBalance(d);
  const allDone =
    Array.isArray(d.deliverables) &&
    d.deliverables.length > 0 &&
    d.deliverables.every((x) => x.done);
  if (balance === 0 && allDone) return 'Paid & Delivered';
  if (balance > 0 && (allDone || (Number(d.paid) || 0) === 0)) return 'Balance Due';
  return 'In Progress';
}

export interface DueUrgency {
  label: string;
  isOverdue: boolean;
  isDueSoon: boolean;
  diffDays: number;
}

export function formatDaysUntilDue(dueDate: string): DueUrgency | null {
  if (!dueDate) return null;
  const parts = dueDate.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;

  const dueLocal = new Date(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round(
    (dueLocal.getTime() - todayLocal.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays < 0) {
    const absDays = Math.abs(diffDays);
    return {
      label: `Overdue by ${absDays}d`,
      isOverdue: true,
      isDueSoon: false,
      diffDays,
    };
  }
  if (diffDays === 0) {
    return {
      label: 'Due today',
      isOverdue: false,
      isDueSoon: true,
      diffDays: 0,
    };
  }
  if (diffDays <= 7) {
    return {
      label: `Due in ${diffDays}d`,
      isOverdue: false,
      isDueSoon: true,
      diffDays,
    };
  }
  return {
    label: dueDate,
    isOverdue: false,
    isDueSoon: false,
    diffDays,
  };
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const parts = isoDate.split('-').map((n) => parseInt(n, 10));
  const base =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
  base.setDate(base.getDate() + days);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildPaymentReminder(deal: Deal, currency: CurrencyCode): string {
  const bal = getDealBalance(deal);
  const dueClause = deal.dueDate ? ` (due ${deal.dueDate})` : '';
  return [
    `Hi ${deal.client},`,
    `Quick reminder regarding "${deal.title}" (${deal.id}): a remaining balance of ${formatCurrency(bal, currency)} is currently open${dueClause}.`,
    `Total agreed: ${formatCurrency(deal.total, currency)} · Settled so far: ${formatCurrency(deal.paid, currency)}.`,
    'Please let us know once processed via UPI / NEFT so we can issue your updated receipt.',
  ].join('\n\n');
}

export function generateCsv(deals: Deal[], currency: CurrencyCode): string {
  const header = [
    'ID',
    'Client',
    'Contact',
    'Deal Title',
    'Category',
    'Currency',
    'Total',
    'Paid',
    'Balance',
    'Status',
    'Due Date',
  ].join(',');

  const rows = deals.map((d) => {
    const tot = Math.round(fromBaseInr(d.total, currency) * 100) / 100;
    const pd = Math.round(fromBaseInr(d.paid, currency) * 100) / 100;
    const bal = Math.max(0, Math.round((tot - pd) * 100) / 100);
    return [
      d.id,
      `"${(d.client || '').replace(/"/g, '""')}"`,
      `"${(d.contact || '').replace(/"/g, '""')}"`,
      `"${(d.title || '').replace(/"/g, '""')}"`,
      d.category,
      currency,
      tot,
      pd,
      bal,
      `"${computeDealStatus(d)}"`,
      d.dueDate || '',
    ].join(',');
  });

  return [header, ...rows].join('\n');
}

export function generateSummary(deals: Deal[], currency: CurrencyCode): string {
  const totalVal = deals.reduce((s, d) => s + (Number(d.total) || 0), 0);
  const collected = deals.reduce((s, d) => s + (Number(d.paid) || 0), 0);
  const lines = [
    'MISHRAJ MANNAGE — ACCEPTED DEALS SUMMARY',
    `Total Deal Value: ${formatCurrency(totalVal, currency)}`,
    `Collected Revenue: ${formatCurrency(collected, currency)}`,
    `Pending Balance: ${formatCurrency(Math.max(0, totalVal - collected), currency)}`,
    '',
    'CLIENT BREAKDOWN:',
    ...deals.map(
      (d) =>
        `- ${d.client} | ${d.title} (${d.category}) — Paid ${formatCurrency(d.paid, currency)} of ${formatCurrency(d.total, currency)} [${computeDealStatus(d)}]`
    ),
  ];
  return lines.join('\n');
}
