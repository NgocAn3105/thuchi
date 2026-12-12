import type { CloudWorkspaceState, Transaction, UserProfile } from '../types';

export const STORAGE_KEY = 'so_thu_chi_transactions_v1';
export const LAST_BACKUP_KEY = 'so_thu_chi_last_backup_v1';
export const USERS_STORAGE_KEY = 'so_thu_chi_users_v1';
export const USERS_UPDATED_AT_KEY = 'so_thu_chi_users_updated_at_v1';
export const ACTIVE_USER_STORAGE_KEY = 'so_thu_chi_active_user_v1';
export const DELETED_IDS_STORAGE_KEY = 'so_thu_chi_deleted_ids_v1';
export const SYNC_CODE_STORAGE_KEY = 'so_thu_chi_sync_code_v1';
export const LAST_SYNC_STORAGE_KEY = 'so_thu_chi_last_sync_v1';
export const APP_PHOTO_STORAGE_KEY = 'so_thu_chi_app_photo_v1';
export const APP_ICON_STORAGE_KEY = 'so_thu_chi_app_icon_v1';
export const APP_PHOTO_UPDATED_AT_KEY = 'so_thu_chi_app_photo_updated_at_v1';
export const DEFAULT_APP_PHOTO = '/anhnen.png';
export const DEFAULT_APP_ICON = '/apple-touch-icon.png';

export const DEFAULT_USERS: UserProfile[] = [
  { id: 'an', name: 'An', avatar: '🧑🏻', color: '#007AFF' },
  { id: 'bee', name: 'Bee', avatar: '🐝', color: '#FF9500' },
];

export interface StorageLike {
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

export function getUserTransactionsKey(userId: string): string {
  return `so_thu_chi_tx_${userId}_v1`;
}

export function getUserBackupKey(userId: string): string {
  return `so_thu_chi_last_backup_${userId}_v1`;
}

export function loadUsers(storage: StorageLike | null = getBrowserStorage()): UserProfile[] {
  if (!storage) return DEFAULT_USERS;
  try {
    const raw = storage.getItem(USERS_STORAGE_KEY);
    if (!raw) return DEFAULT_USERS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length < 2) return DEFAULT_USERS;

    const valid = parsed.filter(
      (u): u is UserProfile =>
        Boolean(u) &&
        typeof u === 'object' &&
        typeof u.id === 'string' &&
        typeof u.name === 'string' &&
        u.name.trim().length > 0 &&
        typeof u.avatar === 'string' &&
        typeof u.color === 'string'
    );
    return valid.length >= 2 ? valid : DEFAULT_USERS;
  } catch {
    return DEFAULT_USERS;
  }
}

export function saveUsers(
  users: UserProfile[],
  storage: StorageLike | null = getBrowserStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  } catch {
    // Ignore storage errors
  }
}

export function loadActiveUserId(
  users: UserProfile[],
  storage: StorageLike | null = getBrowserStorage()
): string {
  const fallback = users[0]?.id ?? DEFAULT_USERS[0].id;
  if (!storage) return fallback;
  try {
    const stored = storage.getItem(ACTIVE_USER_STORAGE_KEY);
    if (stored && users.some((u) => u.id === stored)) {
      return stored;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function saveActiveUserId(
  userId: string,
  storage: StorageLike | null = getBrowserStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(ACTIVE_USER_STORAGE_KEY, userId);
  } catch {
    // Ignore storage errors
  }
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

export function loadUserTransactions(
  userId: string,
  storage: StorageLike | null = getBrowserStorage()
): Transaction[] {
  if (!storage) return [];
  try {
    const userKey = getUserTransactionsKey(userId);
    const raw = storage.getItem(userKey);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(isValidTransaction) : [];
    }

    // One-time migration: preserve legacy single-user transactions under primary user "an"
    if (userId === 'an') {
      const legacy = loadTransactions(storage);
      if (legacy.length > 0) {
        storage.setItem(userKey, JSON.stringify(legacy));
      }
      return legacy;
    }

    return [];
  } catch {
    return [];
  }
}

export function saveUserTransactions(
  userId: string,
  transactions: Transaction[],
  storage: StorageLike | null = getBrowserStorage()
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(getUserTransactionsKey(userId), JSON.stringify(transactions));
    return true;
  } catch {
    return false;
  }
}

export function loadUserLastBackupAt(
  userId: string,
  storage: StorageLike | null = getBrowserStorage()
): string | null {
  if (!storage) return null;
  try {
    const val = storage.getItem(getUserBackupKey(userId));
    if (val) return val;
    if (userId === 'an') return storage.getItem(LAST_BACKUP_KEY);
    return null;
  } catch {
    return null;
  }
}

export function saveUserLastBackupAt(
  userId: string,
  isoString: string,
  storage: StorageLike | null = getBrowserStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(getUserBackupKey(userId), isoString);
  } catch {
    // Ignore storage errors
  }
}

export function exportBackupJson(transactions: Transaction[], userName?: string): string {
  return JSON.stringify(
    {
      app: 'so-thu-chi-ios',
      version: 1,
      userName: userName ?? undefined,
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

export function loadUsersUpdatedAt(storage: StorageLike | null = getBrowserStorage()): number {
  if (!storage) return 0;
  try {
    const raw = storage.getItem(USERS_UPDATED_AT_KEY);
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) ? num : 0;
  } catch {
    return 0;
  }
}

export function saveUsersUpdatedAt(
  timestamp: number,
  storage: StorageLike | null = getBrowserStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(USERS_UPDATED_AT_KEY, String(timestamp));
  } catch {
    // Ignore storage errors
  }
}

export function loadDeletedIds(
  storage: StorageLike | null = getBrowserStorage()
): Record<string, number> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(DELETED_IDS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, number>;
  } catch {
    return {};
  }
}

export function saveDeletedIds(
  deletedIds: Record<string, number>,
  storage: StorageLike | null = getBrowserStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(DELETED_IDS_STORAGE_KEY, JSON.stringify(deletedIds));
  } catch {
    // Ignore storage errors
  }
}

export function loadSyncCode(storage: StorageLike | null = getBrowserStorage()): string {
  if (!storage) return '';
  try {
    return storage.getItem(SYNC_CODE_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveSyncCode(
  code: string,
  storage: StorageLike | null = getBrowserStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(SYNC_CODE_STORAGE_KEY, code);
  } catch {
    // Ignore storage errors
  }
}

export function loadLastSyncAt(storage: StorageLike | null = getBrowserStorage()): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(LAST_SYNC_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveLastSyncAt(
  isoString: string,
  storage: StorageLike | null = getBrowserStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(LAST_SYNC_STORAGE_KEY, isoString);
  } catch {
    // Ignore storage errors
  }
}

export function loadAppPhoto(storage: StorageLike | null = getBrowserStorage()): string {
  if (!storage) return DEFAULT_APP_PHOTO;
  try {
    const val = storage.getItem(APP_PHOTO_STORAGE_KEY);
    return val && val.trim() ? val : DEFAULT_APP_PHOTO;
  } catch {
    return DEFAULT_APP_PHOTO;
  }
}

export function saveAppPhoto(
  photoUrl: string,
  storage: StorageLike | null = getBrowserStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(APP_PHOTO_STORAGE_KEY, photoUrl);
  } catch {
    // Ignore storage errors
  }
}

export function loadAppIcon(storage: StorageLike | null = getBrowserStorage()): string {
  if (!storage) return DEFAULT_APP_ICON;
  try {
    const val = storage.getItem(APP_ICON_STORAGE_KEY);
    return val && val.trim() ? val : DEFAULT_APP_ICON;
  } catch {
    return DEFAULT_APP_ICON;
  }
}

export function saveAppIcon(
  iconUrl: string,
  storage: StorageLike | null = getBrowserStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(APP_ICON_STORAGE_KEY, iconUrl);
  } catch {
    // Ignore storage errors
  }
}

export function loadAppPhotoUpdatedAt(
  storage: StorageLike | null = getBrowserStorage()
): number {
  if (!storage) return 0;
  try {
    const raw = storage.getItem(APP_PHOTO_UPDATED_AT_KEY);
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) ? num : 0;
  } catch {
    return 0;
  }
}

export function saveAppPhotoUpdatedAt(
  timestamp: number,
  storage: StorageLike | null = getBrowserStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(APP_PHOTO_UPDATED_AT_KEY, String(timestamp));
  } catch {
    // Ignore storage errors
  }
}

export function buildCloudWorkspaceState(
  users: UserProfile[],
  storage: StorageLike | null = getBrowserStorage()
): CloudWorkspaceState {
  const transactionsByUser: Record<string, Transaction[]> = {};
  for (const user of users) {
    transactionsByUser[user.id] = loadUserTransactions(user.id, storage);
  }

  return {
    version: 1,
    updatedAt: Date.now(),
    users,
    userUpdatedAt: loadUsersUpdatedAt(storage),
    appPhoto: loadAppPhoto(storage),
    appIcon: loadAppIcon(storage),
    appPhotoUpdatedAt: loadAppPhotoUpdatedAt(storage),
    transactionsByUser,
    deletedIds: loadDeletedIds(storage),
  };
}

export function applyCloudWorkspaceState(
  state: CloudWorkspaceState,
  storage: StorageLike | null = getBrowserStorage()
): void {
  saveUsers(state.users, storage);
  saveUsersUpdatedAt(state.userUpdatedAt, storage);
  if (state.appPhoto) {
    saveAppPhoto(state.appPhoto, storage);
  }
  if (state.appIcon) {
    saveAppIcon(state.appIcon, storage);
  }
  if (typeof state.appPhotoUpdatedAt === 'number') {
    saveAppPhotoUpdatedAt(state.appPhotoUpdatedAt, storage);
  }
  saveDeletedIds(state.deletedIds ?? {}, storage);
  for (const [userId, txs] of Object.entries(state.transactionsByUser ?? {})) {
    saveUserTransactions(userId, txs, storage);
  }
}
