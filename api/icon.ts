import {
  getRedisClient,
  normalizeSyncCode,
  safeParseCloudState,
  type ApiRequest,
  type ApiResponse,
} from './_redis.js';

function decodeDataUrl(dataUrl: string): { mime: string; bytes: Uint8Array } | null {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i.exec(dataUrl);
  if (!match) return null;

  const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { mime, bytes };
}

function redirectToDefaultIcon(res: ApiResponse, size: string) {
  const target =
    size === '512'
      ? '/icon-512.png'
      : size === '192'
        ? '/icon-192.png'
        : '/apple-touch-icon.png';
  res.setHeader('Location', target);
  res.status(302).end();
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  const rawSize = Array.isArray(req.query?.size) ? req.query?.size[0] : req.query?.size;
  const size = typeof rawSize === 'string' ? rawSize : '180';

  const rawCode = Array.isArray(req.query?.code) ? req.query?.code[0] : req.query?.code;
  const code = normalizeSyncCode(typeof rawCode === 'string' ? rawCode : '');

  const redis = getRedisClient();
  if (!redis || code.length < 4) {
    redirectToDefaultIcon(res, size);
    return;
  }

  try {
    const rawValue = await redis.get<unknown>(`so_thu_chi_sync:${code}`);
    const state = safeParseCloudState(rawValue);
    const candidate = state?.appIcon || state?.appPhoto || '';
    const decoded = candidate.startsWith('data:image/') ? decodeDataUrl(candidate) : null;

    if (!decoded) {
      redirectToDefaultIcon(res, size);
      return;
    }

    res.setHeader('Content-Type', decoded.mime);
    res.status(200).end(decoded.bytes);
  } catch {
    redirectToDefaultIcon(res, size);
  }
}
