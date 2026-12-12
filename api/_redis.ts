import { Redis } from '@upstash/redis';

declare const process: {
  env: Record<string, string | undefined>;
};

export type TransactionType = 'expense' | 'income';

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
  date: string;
  time: string;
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

export interface ApiRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface ApiResponse {
  status(code: number): ApiResponse;
  json(payload: unknown): void;
  setHeader(name: string, value: string): void;
  end(chunk?: Uint8Array | string): void;
}

export function normalizeSyncCode(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_-]/g, '');
}

export function getRedisClient(): Redis | null {
  const directPairs: [string | undefined, string | undefined][] = [
    [process.env.KV_REST_API_URL, process.env.KV_REST_API_TOKEN],
    [process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN],
  ];

  for (const [url, token] of directPairs) {
    if (url && token) {
      return new Redis({ url: url.replace(/\/$/, ''), token });
    }
  }

  for (const key of Object.keys(process.env)) {
    if (key.endsWith('_REST_API_URL')) {
      const tokenKey = key.replace(/_REST_API_URL$/, '_REST_API_TOKEN');
      const url = process.env[key];
      const token = process.env[tokenKey];
      if (url && token) {
        return new Redis({ url: url.replace(/\/$/, ''), token });
      }
    }
  }

  return null;
}

export function safeParseCloudState(rawValue: unknown): CloudWorkspaceState | null {
  if (!rawValue) return null;
  if (typeof rawValue === 'string') {
    try {
      const parsed = JSON.parse(rawValue) as CloudWorkspaceState;
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }
  if (typeof rawValue === 'object') {
    return rawValue as CloudWorkspaceState;
  }
  return null;
}
