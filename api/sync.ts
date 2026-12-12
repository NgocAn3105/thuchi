import {
  getRedisClient,
  normalizeSyncCode,
  safeParseCloudState,
  type ApiRequest,
  type ApiResponse,
  type CloudWorkspaceState,
  type Transaction,
} from './_redis.js';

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
      appPhoto: incoming.appPhoto,
      appIcon: incoming.appIcon,
      appPhotoUpdatedAt: incoming.appPhotoUpdatedAt || 0,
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

  const basePhotoAt = base.appPhotoUpdatedAt || 0;
  const incomingPhotoAt = incoming.appPhotoUpdatedAt || 0;
  const useIncomingPhoto = incomingPhotoAt >= basePhotoAt;
  const appPhoto = useIncomingPhoto
    ? incoming.appPhoto ?? base.appPhoto
    : base.appPhoto ?? incoming.appPhoto;
  const appIcon = useIncomingPhoto
    ? incoming.appIcon ?? base.appIcon
    : base.appIcon ?? incoming.appIcon;
  const appPhotoUpdatedAt = Math.max(basePhotoAt, incomingPhotoAt);

  return {
    version: 1,
    updatedAt: Math.max(base.updatedAt || 0, incoming.updatedAt || 0, Date.now()),
    users,
    userUpdatedAt,
    appPhoto,
    appIcon,
    appPhotoUpdatedAt,
    transactionsByUser,
    deletedIds,
  };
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

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  const redis = getRedisClient();
  if (!redis) {
    res.status(503).json({
      ok: false,
      configured: false,
      error:
        'Chưa kết nối Upstash Redis trong Vercel Storage (thiếu biến KV_REST_API_URL / UPSTASH_REDIS_REST_URL).',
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
      const rawValue = await redis.get<unknown>(redisKey);
      const state = safeParseCloudState(rawValue);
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
      const rawExisting = await redis.get<unknown>(redisKey);
      const existingState = safeParseCloudState(rawExisting);

      const merged = mergeCloudStates(existingState, incomingState);
      await redis.set(redisKey, JSON.stringify(merged));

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
