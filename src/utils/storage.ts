import type { Transaction } from '../types';

export const STORAGE_KEY = 'so_thu_chi_transactions_v1';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors in private mode
  }
  return null;
}

export function isValidTransaction(item: unknown): item is Transaction {
  if (!item || typeof item !== 'object') return false;
  const tx = item as Record<string, unknown>;
  return (
    typeof tx.id === 'string' &&
    (tx.type === 'expense' || tx.type === 'income') &&
    typeof tx.title === 'string' &&
    typeof tx.amount === 'number' &&
    Number.isFinite(tx.amount) &&
    tx.amount > 0 &&
    typeof tx.category === 'string' &&
    typeof tx.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(tx.date) &&
    typeof tx.time === 'string' &&
    typeof tx.createdAt === 'number'
  );
}

export function loadTransactions(storage: StorageLike | null = getBrowserStorage()): Transaction[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidTransaction);
  } catch {
    return [];
  }
}

export function saveTransactions(
  transactions: Transaction[],
  storage: StorageLike | null = getBrowserStorage()
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    return true;
  } catch {
    return false;
  }
}

export function exportBackupJson(transactions: Transaction[]): string {
  return JSON.stringify(
    {
      app: 'so-thu-chi-ios',
      version: 1,
      exportedAt: new Date().toISOString(),
      transactions,
    },
    null,
    2
  );
}

export function parseImportJson(raw: string): Transaction[] | null {
  try {
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { transactions?: unknown }).transactions)
        ? (parsed as { transactions: unknown[] }).transactions
        : null;
    if (!list) return null;
    return list.filter(isValidTransaction);
  } catch {
    return null;
  }
}

export function createTransactionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tx_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
