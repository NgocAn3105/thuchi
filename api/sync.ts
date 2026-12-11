declare const process: {
  env: Record<string, string | undefined>;
};

type TransactionType = 'expense' | 'income';

interface UserProfile {
  id: string;
  name: string;
  avatar: string;
  color: string;
}

interface Transaction {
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

interface CloudWorkspaceState {
  version: 1;
  updatedAt: number;
  users: UserProfile[];
  userUpdatedAt: number;
  transactionsByUser: Record<string, Transaction[]>;
  deletedIds: Record<string, number>;
}

interface ApiRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  status(code: number): ApiResponse;
  json(payload: unknown): void;
  setHeader(name: string, value: string): void;
}

function normalizeSyncCode(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_-]/g, '');
}

function getTxTimestamp(tx: Transaction): number {
  return tx.updatedAt ?? tx.createdAt;
}

function mergeCloudStates(
  base: CloudWorkspaceState | null,
  incoming: CloudWorkspaceState
): CloudWorkspaceState {
  if (!base) {
    return {
      version: 1,
      updatedAt: Math.max(incoming.updatedAt || 0, Date.now()),
      users: Array.isArray(incoming.users) ? incoming.users : [],
      userUpdatedAt: incoming.userUpdatedAt || 0,
      transactionsByUser: incoming.transactionsByUser ?? {},
      deletedIds: incoming.deletedIds ?? {},
    };
  }

  const deletedIds: Record<string, number> = { ...(base.deletedIds ?? {}) };
  for (const [txId, delAt] of Object.entries(incoming.deletedIds ?? {})) {
    if (typeof delAt === 'number' && delAt > (deletedIds[txId] ?? 0)) {
      deletedIds[txId] = delAt;
    }
  }

  const baseUserAt = base.userUpdatedAt || 0;
  const incomingUserAt = incoming.userUpdatedAt || 0;
  const useIncomingUsers = incomingUserAt >= baseUserAt;
  const users = useIncomingUsers ? incoming.users : base.users;
  const userUpdatedAt = Math.max(baseUserAt, incomingUserAt);

  const userIds = new Set<string>([
    ...(Array.isArray(users) ? users.map((u) => u.id) : []),
    ...Object.keys(base.transactionsByUser ?? {}),
    ...Object.keys(incoming.transactionsByUser ?? {}),
  ]);

  const transactionsByUser: Record<string, Transaction[]> = {};

  for (const userId of userIds) {
    const byId = new Map<string, Transaction>();
    const combined = [
      ...(base.transactionsByUser?.[userId] ?? []),
      ...(incoming.transactionsByUser?.[userId] ?? []),
    ];

    for (const tx of combined) {
      if (!tx || typeof tx.id !== 'string') continue;
      const txTs = getTxTimestamp(tx);
      const deletedAt = deletedIds[tx.id];
      if (deletedAt !== undefined && deletedAt >= txTs) {
        continue;
      }

      const existing = byId.get(tx.id);
      if (!existing || txTs > getTxTimestamp(existing)) {
        byId.set(tx.id, tx);
      }
    }

    transactionsByUser[userId] = Array.from(byId.values()).sort(
      (a, b) => b.createdAt - a.createdAt
    );
  }

  return {
    version: 1,
    updatedAt: Math.max(base.updatedAt || 0, incoming.updatedAt || 0, Date.now()),
    users,
    userUpdatedAt,
    transactionsByUser,
    deletedIds,
  };
}

function getRedisConfig(): { url: string; token: string } | null {
  const directPairs: [string | undefined, string | undefined][] = [
    [process.env.KV_REST_API_URL, process.env.KV_REST_API_TOKEN],
    [process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN],
  ];

  for (const [url, token] of directPairs) {
    if (url && token) {
      return { url: url.replace(/\/$/, ''), token };
    }
  }

  // Fallback: detect custom prefix REST env vars created by Vercel Storage (e.g. THUCHI_KV_REST_API_URL)
  for (const key of Object.keys(process.env)) {
    if (key.endsWith('_REST_API_URL')) {
      const tokenKey = key.replace(/_REST_API_URL$/, '_REST_API_TOKEN');
      const url = process.env[key];
      const token = process.env[tokenKey];
      if (url && token) {
        return { url: url.replace(/\/$/, ''), token };
      }
    }
  }

  return null;
}

async function runRedisCommand<T>(
  cfg: { url: string; token: string },
  command: unknown[]
): Promise<T> {
  const response = await fetch(cfg.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Upstash Redis HTTP ${response.status}${errText ? `: ${errText}` : ''}`);
  }

  const data = (await response.json()) as { result?: T; error?: string };
  if (data.error) {
    throw new Error(data.error);
  }
  return data.result as T;
}

function parseBody(rawBody: unknown): Record<string, unknown> | null {
  if (!rawBody) return null;
  if (typeof rawBody === 'string') {
    try {
      return JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  if (typeof rawBody === 'object') {
    return rawBody as Record<string, unknown>;
  }
  return null;
}

function safeParseCloudState(rawJson: string | null): CloudWorkspaceState | null {
  if (!rawJson) return null;
  try {
    const parsed = JSON.parse(rawJson) as CloudWorkspaceState;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  const cfg = getRedisConfig();
  if (!cfg) {
    res.status(503).json({
      ok: false,
      configured: false,
      error: 'Chưa kết nối Upstash Redis trong Vercel Storage (thiếu biến KV_REST_API_URL / UPSTASH_REDIS_REST_URL).',
    });
    return;
  }

  const method = (req.method || 'GET').toUpperCase();

  if (method === 'GET') {
    const rawCode = Array.isArray(req.query?.code)
      ? req.query?.code[0]
      : req.query?.code;
    const code = normalizeSyncCode(typeof rawCode === 'string' ? rawCode : '');

    if (code.length < 4) {
      res.status(400).json({
        ok: false,
        configured: true,
        error: 'Mã đồng bộ cần ít nhất 4 ký tự.',
      });
      return;
    }

    try {
      const redisKey = `so_thu_chi_sync:${code}`;
      const rawJson = await runRedisCommand<string | null>(cfg, ['GET', redisKey]);
      const state = safeParseCloudState(rawJson);
      res.status(200).json({
        ok: true,
        configured: true,
        state,
        serverTime: Date.now(),
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        configured: true,
        error: err instanceof Error ? err.message : 'Lỗi đọc dữ liệu đồng bộ.',
      });
    }
    return;
  }

  if (method === 'POST') {
    const body = parseBody(req.body);
    const code = normalizeSyncCode(
      typeof body?.code === 'string' ? body.code : ''
    );
    const incomingState = body?.state as CloudWorkspaceState | undefined;

    if (code.length < 4) {
      res.status(400).json({
        ok: false,
        configured: true,
        error: 'Mã đồng bộ cần ít nhất 4 ký tự.',
      });
      return;
    }

    if (!incomingState || typeof incomingState !== 'object') {
      res.status(400).json({
        ok: false,
        configured: true,
        error: 'Thiếu dữ liệu state để đồng bộ.',
      });
      return;
    }

    try {
      const redisKey = `so_thu_chi_sync:${code}`;
      const rawExisting = await runRedisCommand<string | null>(cfg, ['GET', redisKey]);
      const existingState = safeParseCloudState(rawExisting);

      const merged = mergeCloudStates(existingState, incomingState);
      await runRedisCommand<string>(cfg, ['SET', redisKey, JSON.stringify(merged)]);

      res.status(200).json({
        ok: true,
        configured: true,
        state: merged,
        serverTime: Date.now(),
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        configured: true,
        error: err instanceof Error ? err.message : 'Lỗi lưu dữ liệu đồng bộ.',
      });
    }
    return;
  }

  res.status(405).json({ ok: false, configured: true, error: 'Method not allowed' });
}
