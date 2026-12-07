import { Check, X } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { CurrencyCode, Deal, DealCategory } from '../types';
import {
  CURRENCIES,
  formatCurrency,
  fromBaseInr,
  toBaseInr,
} from '../utils/currency';

interface DealFormModalProps {
  isOpen: boolean;
  editingDeal: Deal | null;
  prefillClient?: { client: string; contact: string } | null;
  deals: Deal[];
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (dealInput: Omit<Deal, 'id'> & { id?: string }) => void;
}

interface ClientSummary {
  client: string;
  contact: string;
  total: number;
  count: number;
}

export function DealFormModal({
  isOpen,
  editingDeal,
  prefillClient,
  deals,
  currency,
  onClose,
  onSave,
}: DealFormModalProps) {
  const clientList = useMemo<ClientSummary[]>(() => {
    const map: Record<string, ClientSummary> = {};
    deals.forEach((d) => {
      const name = (d.client || '').trim();
      if (!name) return;
      if (!map[name]) {
        map[name] = { client: name, contact: d.contact || '', total: 0, count: 0 };
      }
      if (!map[name].contact && d.contact) map[name].contact = d.contact;
      map[name].total += Number(d.total) || 0;
      map[name].count += 1;
    });
    return Object.values(map);
  }, [deals]);

  const [clientMode, setClientMode] = useState<'existing' | 'new'>('existing');
  const [selectedClient, setSelectedClient] = useState('');
  const [newClientName, setNewClientName] = useState('');
  const [newClientContact, setNewClientContact] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DealCategory>('Website');
  const [totalStr, setTotalStr] = useState('');
  const [paidStr, setPaidStr] = useState('0');
  const [dueDate, setDueDate] = useState('');
  const [deliverablesText, setDeliverablesText] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');

    if (editingDeal) {
      const existsInList = clientList.some((c) => c.client === editingDeal.client);
      setClientMode(existsInList ? 'existing' : 'new');
      setSelectedClient(editingDeal.client);
      setNewClientName(editingDeal.client);
      setNewClientContact(editingDeal.contact || '');
      setTitle(editingDeal.title);
      setCategory(editingDeal.category);
      setTotalStr(
        String(Math.round(fromBaseInr(editingDeal.total, currency) * 100) / 100)
      );
      setPaidStr(
        String(Math.round(fromBaseInr(editingDeal.paid, currency) * 100) / 100)
      );
      setDueDate(editingDeal.dueDate || '');
      setDeliverablesText(
        (editingDeal.deliverables || []).map((x) => x.text).join('\n')
      );
      setNotes(editingDeal.notes || '');
    } else {
      const targetClient = prefillClient?.client || clientList[0]?.client || '';
      const existsInList =
        targetClient && clientList.some((c) => c.client === targetClient);
      setClientMode(existsInList || clientList.length > 0 ? 'existing' : 'new');
      setSelectedClient(targetClient);
      setNewClientName(prefillClient?.client || '');
      setNewClientContact(prefillClient?.contact || '');
      setTitle('');
      setCategory('Website');
      setTotalStr('');
      setPaidStr('0');
      setDueDate('');
      setDeliverablesText('');
      setNotes('');
    }
  }, [isOpen, editingDeal, prefillClient, clientList, currency]);

  if (!isOpen) return null;

  const cfg = CURRENCIES[currency] || CURRENCIES.INR;
  const activeExisting =
    clientList.find((c) => c.client === selectedClient) || clientList[0] || null;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    let finalClient = '';
    let finalContact = '';

    if (clientMode === 'existing' && activeExisting) {
      finalClient = activeExisting.client;
      finalContact = activeExisting.contact;
    } else {
      finalClient = newClientName.trim();
      finalContact = newClientContact.trim();
    }

    if (!finalClient) {
      setErrorMsg('Please enter or select a client name.');
      return;
    }
    if (!title.trim()) {
      setErrorMsg('Please enter a deal or project title.');
      return;
    }

    const delivLines = deliverablesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const deliverables = delivLines.map((text, idx) => ({
      text,
      done:
        editingDeal && editingDeal.deliverables[idx]
          ? editingDeal.deliverables[idx].done
          : false,
    }));

    onSave({
      id: editingDeal?.id,
      client: finalClient,
      contact: finalContact,
      title: title.trim(),
      category,
      total: Math.round(toBaseInr(parseFloat(totalStr) || 0, currency)),
      paid: Math.round(toBaseInr(parseFloat(paidStr) || 0, currency)),
      acceptedDate: editingDeal
        ? editingDeal.acceptedDate
        : new Date().toISOString().slice(0, 10),
      dueDate,
      notes: notes.trim(),
      deliverables,
    });

    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/35 backdrop-blur-md flex items-start sm:items-center justify-center p-3 sm:p-8 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <main className="bg-surface border border-hairline rounded-[24px] shadow-sheet w-full max-w-2xl max-h-[92dvh] overflow-y-auto p-5 sm:p-8 flex flex-col gap-5 sm:gap-6 my-auto">
        <header className="flex items-start justify-between gap-4 pb-4 border-b border-hairline">
          <div>
            <h1
              id="modal-heading"
              className="font-display text-2xl font-semibold tracking-tight text-ink"
            >
              {editingDeal ? 'Edit Accepted Deal' : 'Log Accepted Deal'}
            </h1>
            <p className="text-xs text-ink-muted mt-1">
              Attach a deal to an existing client or register a new client locally.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-canvas text-ink-muted hover:text-ink transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <section aria-label="Client selection" className="flex flex-col gap-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xs font-medium text-ink-muted">
                1. Client Details
              </h2>
              <div
                className="inline-flex rounded-full bg-canvas p-1"
                role="tablist"
                aria-label="Client type"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={clientMode === 'existing'}
                  disabled={clientList.length === 0}
                  onClick={() => setClientMode('existing')}
                  className={`px-3.5 py-1 rounded-full text-xs font-medium transition-all cursor-pointer disabled:opacity-40 ${
                    clientMode === 'existing'
                      ? 'bg-surface text-ink shadow-pill'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  Existing Client
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={clientMode === 'new'}
                  onClick={() => setClientMode('new')}
                  className={`px-3.5 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${
                    clientMode === 'new'
                      ? 'bg-surface text-ink shadow-pill'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  New Client
                </button>
              </div>
            </div>

            {clientMode === 'existing' && activeExisting ? (
              <div className="bg-canvas rounded-2xl p-4 flex flex-col gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-ink">
                    Select Client *
                  </span>
                  <select
                    value={activeExisting.client}
                    onChange={(e) => setSelectedClient(e.target.value)}
                    className="w-full rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-hairline-strong focus:outline-none"
                  >
                    {clientList.map((c) => (
                      <option key={c.client} value={c.client}>
                        {c.client} ({c.count} deal{c.count === 1 ? '' : 's'})
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs text-ink-secondary">
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-olive" strokeWidth={2} />
                    <span>{activeExisting.contact || 'No contact saved'}</span>
                  </div>
                  <span className="font-mono text-xs text-olive tabular-nums">
                    {activeExisting.count} existing deal
                    {activeExisting.count === 1 ? '' : 's'} ·{' '}
                    {formatCurrency(activeExisting.total, currency)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-canvas rounded-2xl p-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-ink">
                    Client / Business Name *
                  </span>
                  <input
                    type="text"
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    placeholder="e.g., Harborview Bakery"
                    className="w-full rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-hairline-strong focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-ink">
                    Phone or Email
                  </span>
                  <input
                    type="text"
                    value={newClientContact}
                    onChange={(e) => setNewClientContact(e.target.value)}
                    placeholder="+91 98201 44321 or email"
                    className="w-full rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-hairline-strong focus:outline-none"
                  />
                </label>
              </div>
            )}
          </section>

          <section aria-label="Deal terms and amounts" className="flex flex-col gap-4">
            <h2 className="text-xs font-medium text-ink-muted">
              2. Accepted Deal Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="text-xs font-medium text-ink">
                  Deal / Project Title *
                </span>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Phase 2 Mobile App & Checkout"
                  className="w-full rounded-xl border border-transparent bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:bg-surface focus:border-hairline-strong focus:outline-none transition-colors"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-ink">
                  Offering Type
                </span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as DealCategory)}
                  className="w-full rounded-xl border border-transparent bg-canvas px-3.5 py-2.5 text-sm text-ink focus:bg-surface focus:border-hairline-strong focus:outline-none"
                >
                  <option value="Website">Website</option>
                  <option value="Product">Product</option>
                  <option value="Service">Service</option>
                  <option value="Retainer">Retainer</option>
                  <option value="Other">Other</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-ink">
                  Deal Total ({cfg.symbol.trim()}) *
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={totalStr}
                  onChange={(e) => setTotalStr(e.target.value)}
                  placeholder="65000"
                  className="w-full rounded-xl border border-transparent bg-canvas px-3.5 py-2.5 font-mono text-sm text-ink focus:bg-surface focus:border-hairline-strong focus:outline-none transition-colors"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-ink">
                  {editingDeal ? 'Paid So Far' : 'Advance Paid'} ({cfg.symbol.trim()})
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={paidStr}
                  onChange={(e) => setPaidStr(e.target.value)}
                  placeholder="32500"
                  className="w-full rounded-xl border border-transparent bg-canvas px-3.5 py-2.5 font-mono text-sm text-ink focus:bg-surface focus:border-hairline-strong focus:outline-none transition-colors"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-ink">Due Date</span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-xl border border-transparent bg-canvas px-3.5 py-2.5 text-sm text-ink focus:bg-surface focus:border-hairline-strong focus:outline-none transition-colors"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-ink">
                Deliverables (one per line)
              </span>
              <textarea
                rows={3}
                value={deliverablesText}
                onChange={(e) => setDeliverablesText(e.target.value)}
                placeholder={'Design & prototype sign-off\nCore build & testing\nFinal handoff & invoice'}
                className="w-full rounded-xl border border-transparent bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:bg-surface focus:border-hairline-strong focus:outline-none transition-colors"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-ink">
                Deal Terms &amp; Notes
              </span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="50% advance via UPI/NEFT; remaining 50% on final delivery."
                className="w-full rounded-xl border border-transparent bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:bg-surface focus:border-hairline-strong focus:outline-none transition-colors"
              />
            </label>
          </section>

          <footer className="pt-4 border-t border-hairline flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-danger">{errorMsg}</span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full bg-surface text-ink border border-hairline hover:border-hairline-strong text-xs font-medium transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-ink text-canvas hover:opacity-90 active:scale-[0.98] text-xs font-medium transition-all cursor-pointer"
              >
                Save Accepted Deal
              </button>
            </div>
          </footer>
        </form>
      </main>
    </div>
  );
}
