export type TransactionType = 'expense' | 'income';

export type TabKey = 'expense' | 'income' | 'compare' | 'history' | 'backup';

export type ComparePeriod = 'day' | 'week' | 'month';

export type ImportMode = 'merge' | 'replace';

export type SyncStatus =
  | 'disabled'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'unconfigured'
  | 'error';

export interface UserProfile {
  id: string;
  name: string;
  avatar: string;
  color: string;
}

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
  updatedAt?: number;
}

export interface CloudWorkspaceState {
  version: 1;
  updatedAt: number;
  users: UserProfile[];
  userUpdatedAt: number;
  appPhoto?: string;
  appIcon?: string;
  appPhotoUpdatedAt?: number;
  transactionsByUser: Record<string, Transaction[]>;
  deletedIds: Record<string, number>;
}

export interface CategoryMeta {
  id: string;
  label: string;
  color: string;
  emoji: string;
  suggestions: string[];
}
