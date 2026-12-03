/**
 * sitemap.xml cho các trang công khai (cùng danh sách với HTML tạo sẵn → không lệch nhau).
 * Phương án A (giữ github.io) không đặt được robots.txt ở gốc tên miền, nên sitemap được gửi thẳng
 * trong Google Search Console. Không ghi <lastmod>: không có ngày sửa đáng tin cho từng trang.
 */
import type { PageMeta } from './pages';
import { absoluteUrl } from './site';

export const SITEMAP_FILE = 'sitemap.xml';

const XML_ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };

const escapeXml = (text: string): string => text.replace(/[&<>"']/g, (c) => XML_ESCAPES[c] ?? c);

export function renderSitemap(pages: readonly Pick<PageMeta, 'path'>[]): string {
  const urls = pages.map((p) => `  <url><loc>${escapeXml(absoluteUrl(p.path))}</loc></url>`);
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...urls, '</urlset>', ''].join('\n');
}
