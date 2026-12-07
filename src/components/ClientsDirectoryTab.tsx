import { ArrowRight, Check, Copy, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CurrencyCode, Deal } from '../types';
import {
  buildPaymentReminder,
  computeDealStatus,
  formatCurrency,
  formatDaysUntilDue,
  getDealBalance,
} from '../utils/currency';

interface ClientsDirectoryTabProps {
  deals: Deal[];
  currency: CurrencyCode;
  onOpenClientHistory: (clientName: string) => void;
  onNewDealForClient: (clientName: string, contact: string) => void;
  onDeleteClient: (clientName: string) => void;
}

interface ClientAggregate {
  name: string;
  contact: string;
  initials: string;
  dealsCount: number;
  totalValue: number;
  totalPaid: number;
  balance: number;
  overdueCount: number;
  urgentUnpaidDeal: Deal | null;
  deals: Deal[];
}

type ClientSort = 'balance' | 'total' | 'alpha';

export function ClientsDirectoryTab({
  deals,
  currency,
  onOpenClientHistory,
  onNewDealForClient,
  onDeleteClient,
}: ClientsDirectoryTabProps) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<ClientSort>('balance');
  const [copiedClient, setCopiedClient] = useState<string | null>(null);
  const [confirmDeleteClient, setConfirmDeleteClient] = useState<string | null>(null);

  const clients = useMemo<ClientAggregate[]>(() => {
    const map: Record<string, ClientAggregate> = {};

    deals.forEach((d) => {
      const name = (d.client || '').trim();
      if (!name) return;

      if (!map[name]) {
        const initials = name
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0])
          .join('')
          .toUpperCase();
        map[name] = {
          name,
          contact: d.contact || '',
          initials: initials || 'CL',
          dealsCount: 0,
          totalValue: 0,
          totalPaid: 0,
          balance: 0,
          overdueCount: 0,
          urgentUnpaidDeal: null,
          deals: [],
        };
      }

      const agg = map[name];
      if (!agg.contact && d.contact) agg.contact = d.contact;
      const tot = Number(d.total) || 0;
      const pd = Number(d.paid) || 0;
      const bal = getDealBalance(d);

      agg.dealsCount += 1;
      agg.totalValue += tot;
      agg.totalPaid += pd;
      agg.balance += bal;
      agg.deals.push(d);

      if (bal > 0) {
        const urgency = formatDaysUntilDue(d.dueDate);
        if (urgency?.isOverdue) agg.overdueCount += 1;
        if (!agg.urgentUnpaidDeal) {
          agg.urgentUnpaidDeal = d;
        } else if (d.dueDate && (!agg.urgentUnpaidDeal.dueDate || d.dueDate < agg.urgentUnpaidDeal.dueDate)) {
          agg.urgentUnpaidDeal = d;
        }
      }
    });

    const q = query.trim().toLowerCase();
    const list = Object.values(map).filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.contact.toLowerCase().includes(q) ||
        c.deals.some((d) => d.title.toLowerCase().includes(q))
      );
    });

    list.sort((a, b) => {
      if (sortBy === 'balance') {
        if (b.balance !== a.balance) return b.balance - a.balance;
        return b.totalValue - a.totalValue;
      }
      if (sortBy === 'total') return b.totalValue - a.totalValue;
      return a.name.localeCompare(b.name);
    });

    return list;
  }, [deals, query, sortBy]);

  function handleCopyClientAction(client: ClientAggregate) {
    const text = client.urgentUnpaidDeal
      ? buildPaymentReminder(client.urgentUnpaidDeal, currency)
      : [
          `MISHRAJ MANNAGE — CLIENT SUMMARY (${client.name})`,
          `Lifetime Value: ${formatCurrency(client.totalValue, currency)} | Settled: ${formatCurrency(client.totalPaid, currency)}`,
          ...client.deals.map(
            (d) =>
              `- ${d.title}: ${formatCurrency(d.total, currency)} [${computeDealStatus(d)}]`
          ),
        ].join('\n');

    try {
      if (navigator.clipboard) navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    setCopiedClient(client.name);
    window.setTimeout(
      () => setCopiedClient((prev) => (prev === client.name ? null : prev)),
      1800
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl sm:text-[36px] font-semibold tracking-[-0.03em] text-ink">
          Clients Directory
        </h1>
        <p className="text-[15px] text-ink-muted mt-1">
          Lifetime value, settled revenue, and open balances aggregated per client.
        </p>
      </div>

      {/* Filter & Sort Toolbar */}
      <div className="bg-surface border border-hairline rounded-[20px] shadow-bento p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <label className="w-full sm:w-80 relative flex items-center">
          <span className="sr-only">Search clients</span>
          <Search
            className="w-4 h-4 text-ink-muted absolute left-3.5 pointer-events-none"
            strokeWidth={1.75}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search client name, contact, or deal..."
            className="w-full rounded-xl border border-transparent bg-canvas pl-10 pr-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:bg-surface focus:border-hairline-strong focus:outline-none transition-colors"
          />
        </label>

        <div
          className="flex flex-wrap sm:inline-flex items-center gap-0.5 bg-canvas p-1 rounded-2xl sm:rounded-full w-full sm:w-auto"
          role="group"
          aria-label="Sort clients"
        >
          {(
            [
              { id: 'balance', label: 'Highest Balance' },
              { id: 'total', label: 'Lifetime Value' },
              { id: 'alpha', label: 'A–Z' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSortBy(opt.id)}
              className={`flex-1 sm:flex-initial text-center px-2.5 sm:px-3.5 py-1.5 sm:py-1 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                sortBy === opt.id
                  ? 'bg-surface text-ink shadow-pill'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {clients.length === 0 ? (
        <div className="bg-surface border border-hairline rounded-[20px] shadow-bento p-12 text-center">
          <p className="font-display text-lg font-semibold text-ink tracking-tight">
            No matching clients
          </p>
          <p className="text-sm text-ink-muted mt-1">
            Adjust your search or log a new deal to register a client.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
          {clients.map((c) => {
            const isCopied = copiedClient === c.name;
            return (
              <article
                key={c.name}
                className="bg-surface border border-hairline rounded-[20px] shadow-bento p-4 sm:p-5 flex flex-col justify-between gap-4 sm:gap-5"
              >
                <div className="flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-ink text-canvas flex items-center justify-center font-display text-sm font-semibold tracking-tight shrink-0 shadow-sm">
                        {c.initials}
                      </div>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onOpenClientHistory(c.name)}
                          className="font-display text-base font-semibold text-ink hover:text-gold transition-colors tracking-tight truncate block max-w-full text-left cursor-pointer"
                        >
                          {c.name}
                        </button>
                        <p className="text-xs text-ink-muted truncate mt-0.5">
                          {c.contact || 'No contact saved'}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-mono text-ink-muted tabular-nums block">
                        {c.dealsCount} deal{c.dealsCount === 1 ? '' : 's'}
                      </span>
                      {c.overdueCount > 0 ? (
                        <span className="text-[11px] font-medium text-danger block mt-0.5">
                          {c.overdueCount} overdue
                        </span>
                      ) : c.balance === 0 ? (
                        <span className="text-[11px] font-medium text-olive block mt-0.5">
                          Settled
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-gold block mt-0.5">
                          Balance open
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-2xl bg-canvas p-3">
                    <div className="min-w-0">
                      <span className="block text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                        Lifetime
                      </span>
                      <span className="block font-mono text-xs font-semibold text-ink tabular-nums mt-0.5 truncate">
                        {formatCurrency(c.totalValue, currency)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                        Settled
                      </span>
                      <span className="block font-mono text-xs font-semibold text-olive tabular-nums mt-0.5 truncate">
                        {formatCurrency(c.totalPaid, currency)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                        Balance
                      </span>
                      <span
                        className={`block font-mono text-xs font-semibold tabular-nums mt-0.5 truncate ${
                          c.balance > 0 ? 'text-gold' : 'text-ink-muted'
                        }`}
                      >
                        {formatCurrency(c.balance, currency)}
                      </span>
                    </div>
                  </div>
                </div>

                <footer className="pt-3.5 border-t border-hairline flex flex-wrap items-center justify-between gap-2">
                  {confirmDeleteClient === c.name ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                      <span className="text-xs font-medium text-danger">
                        Delete client &amp; {c.dealsCount} deal{c.dealsCount === 1 ? '' : 's'}?
                      </span>
                      <div className="flex items-center gap-1.5 ml-auto">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteClient(null)}
                          className="px-2.5 py-1 rounded-full border border-hairline bg-canvas text-[11px] font-medium text-ink-muted hover:text-ink cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteClient(c.name);
                            setConfirmDeleteClient(null);
                          }}
                          className="px-3 py-1 rounded-full bg-danger text-white dark:text-canvas text-[11px] font-medium hover:opacity-90 cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyClientAction(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-hairline bg-canvas hover:border-hairline-strong text-[11px] font-medium text-ink transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3 h-3 text-olive" strokeWidth={2.25} />
                              <span className="text-olive">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3 text-gold" strokeWidth={1.75} />
                              <span>{c.balance > 0 ? 'Reminder' : 'Summary'}</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onNewDealForClient(c.name, c.contact)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-hairline bg-canvas hover:border-hairline-strong text-[11px] font-medium text-ink transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3 h-3" strokeWidth={2} />
                          <span>Deal</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteClient(c.name)}
                          aria-label={`Delete client ${c.name}`}
                          title="Delete client and all their deals"
                          className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-hairline bg-canvas text-ink-muted hover:text-danger hover:border-danger/40 hover:bg-danger-soft transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" strokeWidth={1.75} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenClientHistory(c.name)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:text-gold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>History</span>
                        <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    </>
                  )}
                </footer>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
