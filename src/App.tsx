import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  FileText,
  HardDrive,
  Layers,
  LayoutGrid,
  Moon,
  Plus,
  Search,
  Sun,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CategoryBreakdown } from './components/CategoryBreakdown';
import { ClientDetailView } from './components/ClientDetailView';
import { ClientsDirectoryTab } from './components/ClientsDirectoryTab';
import { CurrencySelect } from './components/CurrencySelect';
import { DealDetailDrawer } from './components/DealDetailDrawer';
import { DealFormModal } from './components/DealFormModal';
import { DealsTable } from './components/DealsTable';
import { DueRadarSection } from './components/DueRadarSection';
import { ExportBackupTab } from './components/ExportBackupTab';
import { InvoiceGeneratorView } from './components/InvoiceGeneratorView';
import {
  MonthlyRevenueChart,
  formatMonthLabel,
} from './components/MonthlyRevenueChart';
import { useDealsStore } from './hooks/useDealsStore';
import { AppView, DashboardTab, Deal, DealCategory } from './types';
import {
  computeDealStatus,
  formatCurrency,
  getDealBalance,
} from './utils/currency';

const CATEGORY_FILTERS: Array<'All' | DealCategory> = [
  'All',
  'Website',
  'Product',
  'Service',
  'Retainer',
];

export default function App() {
  const {
    deals,
    currency,
    setCurrency,
    businessProfile,
    setBusinessProfile,
    theme,
    toggleTheme,
    saveDeal,
    deleteDeal,
    deleteDeals,
    deleteClient,
    toggleDeliverable,
    addDeliverable,
    removeDeliverable,
    recordPayment,
    markDealsSettled,
    renewRetainerDeal,
    restoreDeals,
  } = useDealsStore();

  const [view, setView] = useState<AppView>('dashboard');
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [activeCategory, setActiveCategory] = useState<'All' | DealCategory>('All');
  const [activeStatus, setActiveStatus] = useState<string>('All');
  const [activeMonth, setActiveMonth] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal & Drawer state
  const [drawerDealId, setDrawerDealId] = useState<string | null>(null);
  const [dealModalOpen, setDealModalOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [prefillClient, setPrefillClient] = useState<{
    client: string;
    contact: string;
  } | null>(null);

  // Cross-screen navigation context
  const [activeClientName, setActiveClientName] = useState<string>(
    () => deals[0]?.client || 'Northwind Roasters'
  );
  const [invoiceDealId, setInvoiceDealId] = useState<string | null>(
    () => deals[0]?.id || null
  );

  // Global Escape handler for overlays
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (dealModalOpen) setDealModalOpen(false);
        else if (drawerDealId) setDrawerDealId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dealModalOpen, drawerDealId]);

  const totalValue = useMemo(
    () => deals.reduce((s, d) => s + (Number(d.total) || 0), 0),
    [deals]
  );
  const collected = useMemo(
    () => deals.reduce((s, d) => s + (Number(d.paid) || 0), 0),
    [deals]
  );
  const pending = Math.max(0, totalValue - collected);
  const pendingCount = useMemo(
    () => deals.filter((d) => getDealBalance(d) > 0).length,
    [deals]
  );
  const collectedPct =
    totalValue > 0 ? Math.round((collected / totalValue) * 100) : 0;

  const clientCount = useMemo(
    () => new Set(deals.map((d) => (d.client || '').trim()).filter(Boolean)).size,
    [deals]
  );

  const { delivDone, delivTotal } = useMemo(() => {
    let done = 0;
    let total = 0;
    deals.forEach((d) => {
      if (Array.isArray(d.deliverables)) {
        total += d.deliverables.length;
        done += d.deliverables.filter((x) => x.done).length;
      }
    });
    return { delivDone: done, delivTotal: total };
  }, [deals]);

  const filteredDeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deals.filter((d) => {
      const matchesCat = activeCategory === 'All' || d.category === activeCategory;
      const status = computeDealStatus(d);
      const matchesStatus =
        activeStatus === 'All'
          ? true
          : activeStatus === 'Outstanding'
            ? getDealBalance(d) > 0
            : status === activeStatus;
      const matchesMonth =
        !activeMonth || (d.acceptedDate || '').slice(0, 7) === activeMonth;
      const matchesSearch =
        !q ||
        (d.client || '').toLowerCase().includes(q) ||
        (d.title || '').toLowerCase().includes(q) ||
        (d.notes || '').toLowerCase().includes(q);
      return matchesCat && matchesStatus && matchesMonth && matchesSearch;
    });
  }, [deals, activeCategory, activeStatus, activeMonth, searchQuery]);

  const drawerDeal = drawerDealId
    ? deals.find((d) => d.id === drawerDealId) || null
    : null;

  function openNewDealModal() {
    setEditingDeal(null);
    setPrefillClient(null);
    setDealModalOpen(true);
  }

  function openNewDealForClient(client: string, contact: string) {
    setEditingDeal(null);
    setPrefillClient({ client, contact });
    setDealModalOpen(true);
  }

  function openEditDealModal(deal: Deal) {
    setDrawerDealId(null);
    setEditingDeal(deal);
    setPrefillClient(null);
    setDealModalOpen(true);
  }

  function openClientHistory(clientName: string) {
    setDrawerDealId(null);
    setActiveClientName(clientName);
    setView('client-detail');
  }

  function openInvoiceGenerator(dealId?: string) {
    setDrawerDealId(null);
    if (dealId) setInvoiceDealId(dealId);
    setView('invoice-generator');
  }

  function drillToLedger(opts: {
    category?: 'All' | DealCategory;
    status?: string;
    month?: string | null;
  }) {
    setActiveCategory(opts.category ?? 'All');
    setActiveStatus(opts.status ?? 'All');
    setActiveMonth(opts.month === undefined ? null : opts.month);
    setSearchQuery('');
    setActiveTab('deals');
  }

  if (view === 'client-detail') {
    return (
      <ClientDetailView
        deals={deals}
        currency={currency}
        activeClientName={activeClientName}
        onSelectClient={setActiveClientName}
        onCurrencyChange={setCurrency}
        onBackToDashboard={() => {
          setActiveTab('clients');
          setView('dashboard');
        }}
        onRecordPayment={recordPayment}
        onToggleDeliverable={toggleDeliverable}
        onAddDeliverable={addDeliverable}
        onRemoveDeliverable={removeDeliverable}
        onRenewRetainer={renewRetainerDeal}
        onSaveDeal={saveDeal}
        onDeleteDeal={deleteDeal}
        onDeleteClient={(clientName) => {
          deleteClient(clientName);
          setActiveTab('clients');
          setView('dashboard');
        }}
        onOpenReceipt={(dealId) => openInvoiceGenerator(dealId)}
      />
    );
  }

  if (view === 'invoice-generator') {
    return (
      <InvoiceGeneratorView
        deals={deals}
        currency={currency}
        businessProfile={businessProfile}
        initialDealId={invoiceDealId}
        onCurrencyChange={setCurrency}
        onBusinessProfileChange={setBusinessProfile}
        onBackToDashboard={() => setView('dashboard')}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink font-sans transition-colors duration-200">
      {/* Apple Frosted Glass Navigation Bar */}
      <header className="bg-surface/85 backdrop-blur-2xl backdrop-saturate-150 border-b border-hairline sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="h-14 md:h-16 flex items-center justify-between gap-2 sm:gap-4">
            {/* Zone 1: Brand Lockup */}
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="inline-flex items-center gap-2 text-left min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/30 rounded-lg"
            >
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-[8px] sm:rounded-[9px] bg-ink text-canvas flex items-center justify-center font-display text-xs sm:text-sm font-semibold tracking-tight shadow-sm shrink-0">
                M
              </span>
              <span className="font-display text-[15px] sm:text-[17px] font-semibold tracking-[-0.02em] text-ink truncate">
                Mishraj Mannage
              </span>
            </button>

            {/* Zone 2: macOS Segmented Navigation (Desktop) */}
            <nav
              aria-label="Primary sections"
              className="hidden md:flex items-center gap-0.5 bg-black/[0.045] dark:bg-white/[0.07] p-1 rounded-full shrink-0"
            >
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer ${
                  activeTab === 'overview'
                    ? 'bg-surface text-ink shadow-pill'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Overview
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('deals')}
                className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer ${
                  activeTab === 'deals'
                    ? 'bg-surface text-ink shadow-pill'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Ledger · {deals.length}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('clients')}
                className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer ${
                  activeTab === 'clients'
                    ? 'bg-surface text-ink shadow-pill'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Clients · {clientCount}
              </button>

              <button
                type="button"
                onClick={() => openInvoiceGenerator(deals[0]?.id)}
                className="px-4 py-1.5 rounded-full text-xs font-medium text-ink-secondary hover:text-ink whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer"
              >
                Invoices
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('export')}
                className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer ${
                  activeTab === 'export'
                    ? 'bg-surface text-ink shadow-pill'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Backup
              </button>
            </nav>

            {/* Zone 3: Theme + Currency + Obsidian Capsule CTA */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={
                  theme === 'dark'
                    ? 'Switch to light theme'
                    : 'Switch to Obsidian dark theme'
                }
                title={theme === 'dark' ? 'Light Mode' : 'Obsidian Dark Mode'}
                className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-hairline hover:border-hairline-strong bg-surface text-ink transition-colors cursor-pointer shrink-0"
              >
                {theme === 'dark' ? (
                  <Sun className="w-3.5 h-3.5 text-gold-bright" strokeWidth={1.75} />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-ink-secondary" strokeWidth={1.75} />
                )}
              </button>
              <CurrencySelect value={currency} onChange={setCurrency} />
              <button
                type="button"
                onClick={openNewDealModal}
                className="inline-flex items-center justify-center gap-1 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-ink text-canvas hover:opacity-90 active:scale-[0.98] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 cursor-pointer whitespace-nowrap shadow-sm shrink-0"
              >
                <Plus className="w-3.5 h-3.5 text-gold-bright" strokeWidth={2.25} />
                <span className="text-xs font-medium tracking-tight sm:hidden">
                  Deal
                </span>
                <span className="text-xs font-medium tracking-tight hidden sm:inline">
                  Log Deal
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 md:py-10 flex flex-col gap-6 sm:gap-8">
        {/* TAB 1: OVERVIEW & REVENUE */}
        {activeTab === 'overview' && (
          <div className="flex flex-col gap-6 sm:gap-8">
            <div className="flex flex-wrap items-end justify-between gap-2 sm:gap-4">
              <div>
                <h1 className="font-display text-2xl sm:text-[40px] font-semibold tracking-[-0.03em] leading-tight text-ink text-balance">
                  Accepted Deals &amp; Revenue
                </h1>
                <p className="text-sm sm:text-[15px] text-ink-muted mt-1">
                  Client retainers, collected payments, and deliverables — saved privately on your device.
                </p>
              </div>
              <span className="hidden sm:inline text-xs font-medium text-ink-muted">
                Local Browser Storage · Zero External APIs
              </span>
            </div>

            {/* 4-Card Interactive Apple Bento KPI Grid */}
            <section
              aria-label="Key financial metrics"
              className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 items-stretch"
            >
              <button
                type="button"
                onClick={() => drillToLedger({ category: 'All', status: 'All' })}
                className="bg-surface border border-hairline hover:border-hairline-strong hover:-translate-y-0.5 rounded-[18px] sm:rounded-[20px] shadow-bento p-4 sm:p-6 flex flex-col justify-between gap-3 sm:gap-4 text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/30"
              >
                <header className="flex items-center justify-between gap-1.5 w-full">
                  <h2 className="text-[11px] sm:text-xs font-medium text-ink-muted truncate">
                    Total Deal Value
                  </h2>
                  <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-canvas border border-hairline flex items-center justify-center shrink-0">
                    <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink" strokeWidth={1.75} />
                  </span>
                </header>
                <div>
                  <p className="font-display text-xl sm:text-3xl font-semibold text-ink tabular-nums tracking-[-0.03em] truncate">
                    {formatCurrency(totalValue, currency)}
                  </p>
                  <p className="text-[11px] sm:text-xs text-ink-muted mt-1">
                    {deals.length} accepted deal{deals.length === 1 ? '' : 's'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => drillToLedger({ status: 'Paid & Delivered' })}
                className="bg-surface border border-hairline hover:border-olive-border hover:-translate-y-0.5 rounded-[18px] sm:rounded-[20px] shadow-bento p-4 sm:p-6 flex flex-col justify-between gap-3 sm:gap-4 text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive/30"
              >
                <header className="flex items-center justify-between gap-1.5 w-full">
                  <h2 className="text-[11px] sm:text-xs font-medium text-olive truncate">
                    Collected
                  </h2>
                  <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-olive-soft border border-olive-border flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-olive" strokeWidth={1.75} />
                  </span>
                </header>
                <div>
                  <p className="font-display text-xl sm:text-3xl font-semibold text-olive tabular-nums tracking-[-0.03em] truncate">
                    {formatCurrency(collected, currency)}
                  </p>
                  <p className="text-[11px] sm:text-xs text-olive mt-1 tabular-nums">
                    {collectedPct}% settled
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => drillToLedger({ status: 'Outstanding' })}
                className="bg-surface border border-hairline hover:border-gold-border hover:-translate-y-0.5 rounded-[18px] sm:rounded-[20px] shadow-bento p-4 sm:p-6 flex flex-col justify-between gap-3 sm:gap-4 text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/30"
              >
                <header className="flex items-center justify-between gap-1.5 w-full">
                  <h2 className="text-[11px] sm:text-xs font-medium text-gold truncate">
                    Pending Balance
                  </h2>
                  <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gold-soft border border-gold-border flex items-center justify-center shrink-0">
                    <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gold" strokeWidth={1.75} />
                  </span>
                </header>
                <div>
                  <p className="font-display text-xl sm:text-3xl font-semibold text-ink tabular-nums tracking-[-0.03em] truncate">
                    {formatCurrency(pending, currency)}
                  </p>
                  <p className="text-[11px] sm:text-xs text-gold mt-1">
                    {pendingCount} deal{pendingCount === 1 ? '' : 's'} due
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => drillToLedger({ status: 'In Progress' })}
                className="bg-surface border border-hairline hover:border-hairline-strong hover:-translate-y-0.5 rounded-[18px] sm:rounded-[20px] shadow-bento p-4 sm:p-6 flex flex-col justify-between gap-3 sm:gap-4 text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/30"
              >
                <header className="flex items-center justify-between gap-1.5 w-full">
                  <h2 className="text-[11px] sm:text-xs font-medium text-ink-muted truncate">
                    Deliverables
                  </h2>
                  <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-canvas border border-hairline flex items-center justify-center shrink-0">
                    <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink" strokeWidth={1.75} />
                  </span>
                </header>
                <div>
                  <p className="font-display text-xl sm:text-3xl font-semibold text-ink tabular-nums tracking-[-0.03em]">
                    {delivDone}{' '}
                    <span className="text-base sm:text-xl text-ink-muted font-normal">
                      / {delivTotal}
                    </span>
                  </p>
                  <p className="text-[11px] sm:text-xs text-ink-muted mt-1">
                    Milestones done
                  </p>
                </div>
              </button>
            </section>

            {/* 2-Column Bento Analytics */}
            <section
              aria-label="Revenue analytics"
              className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch"
            >
              <article className="lg:col-span-2 bg-surface border border-hairline rounded-[20px] shadow-bento p-4 sm:p-7 flex flex-col justify-between">
                <header className="flex flex-wrap items-start justify-between gap-3 sm:gap-4 mb-4">
                  <div>
                    <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
                      Monthly Revenue
                    </h2>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Collected payments compared against remaining deal balances
                    </p>
                  </div>
                  <div className="flex items-center gap-4 pt-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-[3px] bg-olive inline-block" />
                      <span className="text-xs font-medium text-ink-secondary">
                        Collected
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-[3px] bg-gold-bright/35 inline-block" />
                      <span className="text-xs font-medium text-ink-secondary">
                        Remaining
                      </span>
                    </div>
                  </div>
                </header>

                <MonthlyRevenueChart
                  deals={deals}
                  currency={currency}
                  activeMonth={activeMonth}
                  onSelectMonth={(ym) => drillToLedger({ month: ym })}
                />
              </article>

              <article className="bg-surface border border-hairline rounded-[20px] shadow-bento p-4 sm:p-7 flex flex-col justify-between">
                <header className="mb-4">
                  <h2 className="font-display text-lg font-semibold tracking-tight text-ink">
                    By Offering Type
                  </h2>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Click an offering to filter its deals
                  </p>
                </header>
                <CategoryBreakdown
                  deals={deals}
                  currency={currency}
                  onSelectCategory={(cat) => drillToLedger({ category: cat })}
                />
              </article>
            </section>

            {/* Due-Date & Collection Radar */}
            <DueRadarSection
              deals={deals}
              currency={currency}
              onSelectDeal={(id) => setDrawerDealId(id)}
              onSelectClient={openClientHistory}
              onViewOutstanding={() => drillToLedger({ status: 'Outstanding' })}
            />

            {/* Recent Deals Bento Table */}
            <section aria-label="Active client deals" className="flex flex-col gap-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-semibold tracking-tight text-ink">
                    Recent Accepted Deals
                  </h2>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Select any row to record payments or inspect deliverables; click a client name for lifetime history.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => drillToLedger({})}
                  className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:text-gold transition-colors cursor-pointer"
                >
                  <span>View all deals</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
              <DealsTable
                deals={deals.slice(0, 4)}
                currency={currency}
                enableSelection={false}
                enableSorting={false}
                onSelectDeal={(id) => setDrawerDealId(id)}
                onSelectClient={openClientHistory}
                onRecordPayment={recordPayment}
                onMarkSettled={(ids) => markDealsSettled(ids)}
                onDeleteDeals={deleteDeals}
                onRenewRetainer={renewRetainerDeal}
                onOpenReceipt={openInvoiceGenerator}
              />
            </section>
          </div>
        )}

        {/* TAB 2: CLIENTS & DEALS FULL LEDGER */}
        {activeTab === 'deals' && (
          <div className="flex flex-col gap-6">
            <div>
              <h1 className="font-display text-3xl sm:text-[36px] font-semibold tracking-[-0.03em] text-ink">
                Clients &amp; Accepted Deals
              </h1>
              <p className="text-[15px] text-ink-muted mt-1">
                Search, sort, bulk settle, or filter by offering and settlement status.
              </p>
            </div>

            <div className="bg-surface border border-hairline rounded-[20px] shadow-bento p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="w-full lg:w-80">
                <label className="flex flex-col gap-1 w-full">
                  <span className="sr-only">Search clients and deals</span>
                  <div className="relative flex items-center">
                    <Search
                      className="w-4 h-4 text-ink-muted absolute left-3.5 pointer-events-none"
                      strokeWidth={1.75}
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search client, deal, or notes..."
                      className="w-full rounded-xl border border-transparent bg-canvas pl-10 pr-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:bg-surface focus:border-hairline-strong focus:outline-none transition-colors"
                    />
                  </div>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {activeMonth && (
                  <button
                    type="button"
                    onClick={() => setActiveMonth(null)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-gold-border bg-gold-soft text-gold text-xs font-medium cursor-pointer"
                  >
                    <span>Month: {formatMonthLabel(activeMonth)}</span>
                    <X className="w-3 h-3" strokeWidth={2} />
                  </button>
                )}

                <div
                  className="flex flex-wrap items-center gap-0.5 bg-canvas p-1 rounded-2xl sm:rounded-full max-w-full"
                  role="group"
                  aria-label="Filter by category"
                >
                  {CATEGORY_FILTERS.map((cat) => {
                    const isActive = activeCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setActiveCategory(cat)}
                        className={`px-3 sm:px-3.5 py-1 rounded-full text-xs font-medium transition-all duration-150 cursor-pointer ${
                          isActive
                            ? 'bg-surface text-ink shadow-pill'
                            : 'text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>

                <select
                  aria-label="Filter by status"
                  value={activeStatus}
                  onChange={(e) => setActiveStatus(e.target.value)}
                  className="w-full sm:w-auto rounded-full border border-hairline bg-canvas px-3.5 py-1.5 text-xs font-medium text-ink focus:border-hairline-strong focus:outline-none cursor-pointer"
                >
                  <option value="All">All statuses</option>
                  <option value="Outstanding">Outstanding Balance</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Balance Due">Balance Due</option>
                  <option value="Paid & Delivered">Paid &amp; Delivered</option>
                </select>
              </div>
            </div>

            <DealsTable
              deals={filteredDeals}
              currency={currency}
              enableSelection
              enableSorting
              onSelectDeal={(id) => setDrawerDealId(id)}
              onSelectClient={openClientHistory}
              onRecordPayment={recordPayment}
              onMarkSettled={(ids) => markDealsSettled(ids)}
              onDeleteDeals={deleteDeals}
              onRenewRetainer={renewRetainerDeal}
              onOpenReceipt={openInvoiceGenerator}
            />
          </div>
        )}

        {/* TAB 3: CLIENTS DIRECTORY */}
        {activeTab === 'clients' && (
          <ClientsDirectoryTab
            deals={deals}
            currency={currency}
            onOpenClientHistory={openClientHistory}
            onNewDealForClient={openNewDealForClient}
            onDeleteClient={deleteClient}
          />
        )}

        {/* TAB 4: EXPORT & BACKUP */}
        {activeTab === 'export' && (
          <ExportBackupTab
            deals={deals}
            currency={currency}
            onRestoreDeals={restoreDeals}
          />
        )}
      </main>

      {/* Fixed Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile sections"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/90 backdrop-blur-2xl backdrop-saturate-150 border-t border-hairline"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`flex flex-col items-center justify-center gap-0.5 h-full transition-colors cursor-pointer ${
              activeTab === 'overview'
                ? 'text-ink'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <LayoutGrid
              className={`w-[18px] h-[18px] ${
                activeTab === 'overview' ? 'text-gold' : ''
              }`}
              strokeWidth={activeTab === 'overview' ? 2.1 : 1.75}
            />
            <span className="text-[10px] font-medium tracking-tight">
              Overview
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('deals')}
            className={`flex flex-col items-center justify-center gap-0.5 h-full transition-colors cursor-pointer ${
              activeTab === 'deals'
                ? 'text-ink'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Briefcase
              className={`w-[18px] h-[18px] ${
                activeTab === 'deals' ? 'text-gold' : ''
              }`}
              strokeWidth={activeTab === 'deals' ? 2.1 : 1.75}
            />
            <span className="text-[10px] font-medium tracking-tight">
              Ledger
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('clients')}
            className={`flex flex-col items-center justify-center gap-0.5 h-full transition-colors cursor-pointer ${
              activeTab === 'clients'
                ? 'text-ink'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Users
              className={`w-[18px] h-[18px] ${
                activeTab === 'clients' ? 'text-gold' : ''
              }`}
              strokeWidth={activeTab === 'clients' ? 2.1 : 1.75}
            />
            <span className="text-[10px] font-medium tracking-tight">
              Clients
            </span>
          </button>

          <button
            type="button"
            onClick={() => openInvoiceGenerator(deals[0]?.id)}
            className="flex flex-col items-center justify-center gap-0.5 h-full text-ink-muted hover:text-ink transition-colors cursor-pointer"
          >
            <FileText className="w-[18px] h-[18px]" strokeWidth={1.75} />
            <span className="text-[10px] font-medium tracking-tight">
              Invoices
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('export')}
            className={`flex flex-col items-center justify-center gap-0.5 h-full transition-colors cursor-pointer ${
              activeTab === 'export'
                ? 'text-ink'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <HardDrive
              className={`w-[18px] h-[18px] ${
                activeTab === 'export' ? 'text-gold' : ''
              }`}
              strokeWidth={activeTab === 'export' ? 2.1 : 1.75}
            />
            <span className="text-[10px] font-medium tracking-tight">
              Backup
            </span>
          </button>
        </div>
      </nav>

      {/* Deal Detail Slide-Over Sheet */}
      <DealDetailDrawer
        deal={drawerDeal}
        currency={currency}
        onClose={() => setDrawerDealId(null)}
        onRecordPayment={recordPayment}
        onToggleDeliverable={toggleDeliverable}
        onAddDeliverable={addDeliverable}
        onRemoveDeliverable={removeDeliverable}
        onRenewRetainer={renewRetainerDeal}
        onDeleteDeal={(id) => {
          deleteDeal(id);
          setDrawerDealId(null);
        }}
        onEditDeal={openEditDealModal}
        onOpenReceipt={(id) => openInvoiceGenerator(id)}
        onOpenClientHistory={openClientHistory}
      />

      {/* Add / Edit Deal Modal */}
      <DealFormModal
        isOpen={dealModalOpen}
        editingDeal={editingDeal}
        prefillClient={prefillClient}
        deals={deals}
        currency={currency}
        onClose={() => setDealModalOpen(false)}
        onSave={saveDeal}
      />
    </div>
  );
}
