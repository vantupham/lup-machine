/**
 * Thông tin trang dùng cho SEO (thẻ meta, JSON-LD, sitemap). Địa chỉ phải khớp `BASE_PATH` trong vite.config.ts
 * (phương án A: giữ GitHub Pages, không tên miền riêng).
 */
export const SITE_URL = 'https://vantupham.github.io/lupmachine';

/** Tài khoản @lupmachine trên mạng xã hội (đã đăng ký đủ, 2026-12-03). */
export const SOCIAL_HANDLE = '@lupmachine';
/** Các kênh mạng xã hội (chân trang và JSON-LD sameAs). Tên nền tảng giữ nguyên, không dịch. */
export const SOCIAL_LINKS: ReadonlyArray<{ readonly name: string; readonly url: string }> = [
  { name: 'Facebook', url: 'https://www.facebook.com/lupmachine' },
  { name: 'TikTok', url: 'https://www.tiktok.com/@lupmachine' },
  { name: 'YouTube', url: 'https://www.youtube.com/@lupmachine' },
  { name: 'Instagram', url: 'https://www.instagram.com/lupmachine' },
  { name: 'Threads', url: 'https://www.threads.com/@lupmachine' },
  { name: 'X', url: 'https://x.com/lupmachine' },
];
export const SOURCE_CODE_URL = 'https://github.com/vantupham/lupmachine';
export const SOCIAL_PROFILES: readonly string[] = [...SOCIAL_LINKS.map((l) => l.url), SOURCE_CODE_URL];

/** Địa chỉ đầy đủ, có dấu / cuối (GitHub Pages phục vụ thư mục …/index.html; không có / sẽ bị chuyển hướng 301). */
export function absoluteUrl(path: string): string {
  return path === '/' ? `${SITE_URL}/` : `${SITE_URL}${path.replace(/\/+$/, '')}/`;
}
