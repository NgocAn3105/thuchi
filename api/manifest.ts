import {
  normalizeSyncCode,
  type ApiRequest,
  type ApiResponse,
} from './_redis.js';

export default function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');

  const rawCode = Array.isArray(req.query?.code) ? req.query?.code[0] : req.query?.code;
  const code = normalizeSyncCode(typeof rawCode === 'string' ? rawCode : '');
  const rawVersion = Array.isArray(req.query?.v) ? req.query?.v[0] : req.query?.v;
  const version = typeof rawVersion === 'string' ? rawVersion : '';

  const hasCode = code.length >= 4;
  const iconQuery = hasCode
    ? `?code=${encodeURIComponent(code)}${version ? `&v=${encodeURIComponent(version)}` : ''}`
    : '';

  const icons = hasCode
    ? [
        {
          src: `/api/icon${iconQuery}&size=192`,
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any maskable',
        },
        {
          src: `/api/icon${iconQuery}&size=512`,
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any maskable',
        },
      ]
    : [
        {
          src: '/icon-192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any maskable',
        },
        {
          src: '/icon-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any maskable',
        },
      ];

  res.status(200).json({
    name: 'Sổ Thu Chi Cá Nhân',
    short_name: 'Sổ Thu Chi',
    description:
      'Ứng dụng ghi chép chi tiêu, thu nhập hằng ngày và so sánh thu chi theo ngày, tuần, tháng chuẩn iOS.',
    start_url: hasCode ? `/?sync=${encodeURIComponent(code)}` : '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#F2F2F7',
    theme_color: '#007AFF',
    lang: 'vi',
    icons,
  });
}
