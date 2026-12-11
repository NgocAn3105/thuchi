import type { Transaction } from '../types';

export const STORAGE_KEY = 'so_thu_chi_transactions_v1';
export const LAST_BACKUP_KEY = 'so_thu_chi_last_backup_v1';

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

export function createTransactionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tx_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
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

function normalizeImportedTransaction(item: unknown): Transaction | null {
  if (!item || typeof item !== 'object') return null;
  const raw = item as Record<string, unknown>;

  if (raw.type !== 'expense' && raw.type !== 'income') return null;
  if (typeof raw.title !== 'string' || !raw.title.trim()) return null;

  const amount = Number(raw.amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  if (typeof raw.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) {
    return null;
  }

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : createTransactionId(),
    type: raw.type,
    title: raw.title.trim(),
    amount,
    category:
      typeof raw.category === 'string' && raw.category.trim() ? raw.category.trim() : 'Khác',
    date: raw.date,
    time:
      typeof raw.time === 'string' && /^\d{2}:\d{2}$/.test(raw.time) ? raw.time : '00:00',
    note: typeof raw.note === 'string' && raw.note.trim() ? raw.note.trim() : undefined,
    createdAt:
      typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
        ? raw.createdAt
        : Date.now(),
  };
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

export function loadLastBackupAt(storage: StorageLike | null = getBrowserStorage()): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}

export function saveLastBackupAt(
  isoString: string,
  storage: StorageLike | null = getBrowserStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(LAST_BACKUP_KEY, isoString);
  } catch {
    // Ignore storage errors
  }
}

export function exportBackupJson(transactions: Transaction[]): string {
  return JSON.stringify(
    {
      app: 'so-thu-chi-ios',
      version: 1,
      exportedAt: new Date().toISOString(),
      totalCount: transactions.length,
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

    const normalized: Transaction[] = [];
    for (const item of list) {
      const tx = normalizeImportedTransaction(item);
      if (tx) normalized.push(tx);
    }
    return normalized;
  } catch {
    return null;
  }
}

export function mergeTransactions(
  existing: Transaction[],
  incoming: Transaction[]
): {
  merged: Transaction[];
  addedCount: number;
  skippedCount: number;
} {
  const existingIds = new Set(existing.map((tx) => tx.id));
  const newItems: Transaction[] = [];
  let skippedCount = 0;

  for (const tx of incoming) {
    if (existingIds.has(tx.id)) {
      skippedCount += 1;
    } else {
      existingIds.add(tx.id);
      newItems.push(tx);
    }
  }

  return {
    merged: [...newItems, ...existing],
    addedCount: newItems.length,
    skippedCount,
  };
}
