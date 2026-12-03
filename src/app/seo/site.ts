/**
 * Thông tin trang dùng cho SEO (thẻ meta, JSON-LD, sitemap). Địa chỉ phải khớp `BASE_PATH` trong vite.config.ts
 * (phương án A: giữ GitHub Pages, không tên miền riêng).
 */
export const SITE_URL = 'https://vantupham.github.io/lupmachine';

/** Tài khoản @lupmachine trên mạng xã hội (đã đăng ký đủ, 2026-12-03). */
export const SOCIAL_HANDLE = '@lupmachine';
export const SOCIAL_PROFILES: readonly string[] = [
  'https://www.facebook.com/lupmachine',
  'https://www.tiktok.com/@lupmachine',
  'https://www.youtube.com/@lupmachine',
  'https://www.instagram.com/lupmachine',
  'https://www.threads.com/@lupmachine',
  'https://x.com/lupmachine',
  'https://github.com/vantupham/lupmachine',
];

/** Địa chỉ đầy đủ, có dấu / cuối (GitHub Pages phục vụ thư mục …/index.html; không có / sẽ bị chuyển hướng 301). */
export function absoluteUrl(path: string): string {
  return path === '/' ? `${SITE_URL}/` : `${SITE_URL}${path.replace(/\/+$/, '')}/`;
}
