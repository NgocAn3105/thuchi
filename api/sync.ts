import type { CloudWorkspaceState } from '../src/types.js';
import { mergeCloudStates, normalizeSyncCode } from '../src/utils/sync.js';

declare const process: {
  env: Record<string, string | undefined>;
};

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

function getRedisConfig(): { url: string; token: string } | null {
  const url =
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    '';
  const token =
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    '';
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ''), token };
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
    throw new Error(`Upstash Redis error: ${response.status}`);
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

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  const cfg = getRedisConfig();
  if (!cfg) {
    res.status(503).json({
      ok: false,
      configured: false,
      error: 'Chưa kết nối Upstash Redis trong Vercel Storage.',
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
      let state: CloudWorkspaceState | null = null;
      if (rawJson) {
        state = JSON.parse(rawJson) as CloudWorkspaceState;
      }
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
      const existingState = rawExisting
        ? (JSON.parse(rawExisting) as CloudWorkspaceState)
        : null;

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
