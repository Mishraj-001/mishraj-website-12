import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_BUSINESS_PROFILE, SEED_DEALS } from '../data/seedDeals';
import {
  BusinessProfile,
  CurrencyCode,
  Deal,
  PaymentEntry,
  PaymentMethod,
} from '../types';
import {
  CURRENCIES,
  addDaysToIsoDate,
  getDealPayments,
  toBaseInr,
} from '../utils/currency';

const STORAGE_KEY = 'dealledger_accepted_deals_inr_v1';
const CURRENCY_KEY = 'dealledger_currency_v1';
const BIZ_KEY = 'mishraj_business_profile_v1';
const THEME_KEY = 'mishraj_theme_v1';

export type ThemeMode = 'light' | 'dark';

function readStoredDeals(): Deal[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_DEALS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    if (Array.isArray(parsed) && parsed.length === 0) return [];
  } catch {
    // ignore storage errors
  }
  return SEED_DEALS;
}

function readStoredCurrency(): CurrencyCode {
  try {
    const c = window.localStorage.getItem(CURRENCY_KEY) as CurrencyCode | null;
    if (c && CURRENCIES[c]) return c;
  } catch {
    // ignore
  }
  return 'INR';
}

function readStoredBusiness(): BusinessProfile {
  try {
    const raw = window.localStorage.getItem(BIZ_KEY);
    if (!raw) return DEFAULT_BUSINESS_PROFILE;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        name: parsed.name || DEFAULT_BUSINESS_PROFILE.name,
        contact: parsed.contact || '',
        taxId: parsed.taxId || '',
        footer: parsed.footer ?? DEFAULT_BUSINESS_PROFILE.footer,
      };
    }
  } catch {
    // ignore
  }
  return DEFAULT_BUSINESS_PROFILE;
}

function readStoredTheme(): ThemeMode {
  try {
    const t = window.localStorage.getItem(THEME_KEY);
    if (t === 'dark' || t === 'light') return t;
  } catch {
    // ignore
  }
  return 'light';
}

export function useDealsStore() {
  const [deals, setDeals] = useState<Deal[]>(() => readStoredDeals());
  const [currency, setCurrency] = useState<CurrencyCode>(() => readStoredCurrency());
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile>(() =>
    readStoredBusiness()
  );
  const [theme, setTheme] = useState<ThemeMode>(() => readStoredTheme());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(deals));
    } catch {
      // ignore
    }
  }, [deals]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CURRENCY_KEY, currency);
    } catch {
      // ignore
    }
  }, [currency]);

  useEffect(() => {
    try {
      window.localStorage.setItem(BIZ_KEY, JSON.stringify(businessProfile));
    } catch {
      // ignore
    }
  }, [businessProfile]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const saveDeal = useCallback(
    (dealInput: Omit<Deal, 'id'> & { id?: string }) => {
      const generatedId =
        dealInput.id || 'DL-' + Math.floor(1060 + Math.random() * 900);
      const today = new Date().toISOString().slice(0, 10);

      let savedResult: Deal = {
        ...dealInput,
        id: generatedId,
      };

      setDeals((prev) => {
        const existing = prev.find((d) => d.id === generatedId);
        if (existing) {
          const existingPayments = existing.payments;
          savedResult = {
            ...existing,
            ...dealInput,
            id: generatedId,
            payments: dealInput.payments ?? existingPayments,
          };
          return prev.map((d) => (d.id === generatedId ? savedResult : d));
        }
        const paidInr = Number(dealInput.paid) || 0;
        const initialPayments: PaymentEntry[] =
          Array.isArray(dealInput.payments) && dealInput.payments.length > 0
            ? dealInput.payments
            : paidInr > 0
              ? [
                  {
                    id: `PAY-${Date.now()}`,
                    amount: paidInr,
                    date: dealInput.acceptedDate || today,
                    method: 'UPI',
                    note: 'Initial advance',
                  },
                ]
              : [];
        savedResult = {
          ...dealInput,
          id: generatedId,
          payments: initialPayments,
        };
        return [savedResult, ...prev];
      });

      return savedResult;
    },
    []
  );

  const deleteDeal = useCallback((dealId: string) => {
    setDeals((prev) => prev.filter((d) => d.id !== dealId));
  }, []);

  const deleteDeals = useCallback((dealIds: string[]) => {
    const idSet = new Set(dealIds);
    setDeals((prev) => prev.filter((d) => !idSet.has(d.id)));
  }, []);

  const deleteClient = useCallback((clientName: string) => {
    const target = clientName.trim();
    setDeals((prev) => prev.filter((d) => (d.client || '').trim() !== target));
  }, []);

  const toggleDeliverable = useCallback(
    (dealId: string, index: number, done: boolean) => {
      setDeals((prev) =>
        prev.map((d) => {
          if (d.id !== dealId) return d;
          const nextDeliverables = d.deliverables.map((item, i) =>
            i === index ? { ...item, done } : item
          );
          return { ...d, deliverables: nextDeliverables };
        })
      );
    },
    []
  );

  const addDeliverable = useCallback((dealId: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setDeals((prev) =>
      prev.map((d) => {
        if (d.id !== dealId) return d;
        return {
          ...d,
          deliverables: [...(d.deliverables || []), { text: clean, done: false }],
        };
      })
    );
  }, []);

  const removeDeliverable = useCallback((dealId: string, index: number) => {
    setDeals((prev) =>
      prev.map((d) => {
        if (d.id !== dealId) return d;
        return {
          ...d,
          deliverables: (d.deliverables || []).filter((_, i) => i !== index),
        };
      })
    );
  }, []);

  const recordPayment = useCallback(
    (
      dealId: string,
      displayAmount: number,
      method: PaymentMethod = 'UPI',
      note?: string
    ) => {
      if (!displayAmount || displayAmount <= 0) return;
      const inrAmt = Math.round(toBaseInr(displayAmount, currency));
      if (inrAmt <= 0) return;
      const today = new Date().toISOString().slice(0, 10);

      setDeals((prev) =>
        prev.map((d) => {
          if (d.id !== dealId) return d;
          const total = Number(d.total) || inrAmt;
          const currentPaid = Number(d.paid) || 0;
          const remaining = Math.max(0, total - currentPaid);
          const applied = Math.min(remaining, inrAmt);
          if (applied <= 0) return d;

          const basePayments = getDealPayments(d);
          const entry: PaymentEntry = {
            id: `PAY-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            amount: applied,
            date: today,
            method,
            note: note?.trim() || undefined,
          };

          return {
            ...d,
            paid: currentPaid + applied,
            payments: [...basePayments, entry],
          };
        })
      );
    },
    [currency]
  );

  const markDealsSettled = useCallback(
    (dealIds: string[], method: PaymentMethod = 'NEFT') => {
      const idSet = new Set(dealIds);
      const today = new Date().toISOString().slice(0, 10);
      setDeals((prev) =>
        prev.map((d) => {
          if (!idSet.has(d.id)) return d;
          const total = Number(d.total) || 0;
          const currentPaid = Number(d.paid) || 0;
          const remaining = Math.max(0, total - currentPaid);
          if (remaining <= 0) return d;

          const basePayments = getDealPayments(d);
          const entry: PaymentEntry = {
            id: `PAY-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            amount: remaining,
            date: today,
            method,
            note: 'Marked settled',
          };
          return {
            ...d,
            paid: total,
            payments: [...basePayments, entry],
          };
        })
      );
    },
    []
  );

  const renewRetainerDeal = useCallback(
    (dealId: string): Deal | null => {
      const source = deals.find((d) => d.id === dealId);
      if (!source) return null;

      const today = new Date().toISOString().slice(0, 10);
      const nextDue = addDaysToIsoDate(today, 30);
      const newDeal: Deal = {
        ...source,
        id: 'DL-' + Math.floor(1070 + Math.random() * 8900),
        paid: 0,
        acceptedDate: today,
        dueDate: nextDue,
        deliverables: (source.deliverables || []).map((item) => ({
          text: item.text,
          done: false,
        })),
        payments: [],
      };
      setDeals((prev) => [newDeal, ...prev]);
      return newDeal;
    },
    [deals]
  );

  const restoreDeals = useCallback((imported: Deal[]) => {
    setDeals(imported);
  }, []);

  return {
    deals,
    currency,
    setCurrency,
    businessProfile,
    setBusinessProfile,
    theme,
    setTheme,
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
  };
}
