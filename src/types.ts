export type DealCategory = 'Website' | 'Product' | 'Service' | 'Retainer' | 'Other';

export type DealStatus = 'Paid & Delivered' | 'Balance Due' | 'In Progress';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED';

export type PaymentMethod = 'UPI' | 'NEFT' | 'Card' | 'Cash' | 'Wire';

export interface Deliverable {
  text: string;
  done: boolean;
}

export interface PaymentEntry {
  id: string;
  amount: number; // Stored in base INR
  date: string;   // YYYY-MM-DD
  method: PaymentMethod;
  note?: string;
}

export interface Deal {
  id: string;
  client: string;
  contact: string;
  title: string;
  category: DealCategory;
  total: number; // Stored in base INR
  paid: number;  // Stored in base INR
  acceptedDate: string; // YYYY-MM-DD
  dueDate: string;      // YYYY-MM-DD or ''
  notes: string;
  deliverables: Deliverable[];
  payments?: PaymentEntry[];
}

export interface BusinessProfile {
  name: string;
  contact: string;
  taxId: string;
  footer: string;
}

export type DashboardTab = 'overview' | 'deals' | 'clients' | 'export';

export type AppView = 'dashboard' | 'client-detail' | 'invoice-generator';

export type SortField = 'client' | 'total' | 'dueDate' | 'status';
export type SortDirection = 'asc' | 'desc';
