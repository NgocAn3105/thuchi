export type TransactionType = 'expense' | 'income';

export type TabKey = 'expense' | 'income' | 'compare' | 'history' | 'backup';

export type ComparePeriod = 'day' | 'week' | 'month';

export type ImportMode = 'merge' | 'replace';

export interface Transaction {
  id: string;
  type: TransactionType;
  title: string;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD (local date)
  time: string; // HH:mm
  note?: string;
  createdAt: number;
}

export interface CategoryMeta {
  id: string;
  label: string;
  color: string;
  emoji: string;
  suggestions: string[];
}
