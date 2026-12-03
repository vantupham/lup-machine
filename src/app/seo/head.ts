/**
 * Sinh HTML tĩnh cho một trang công khai từ index.html đã build: <title>, mô tả, canonical, Open Graph,
 * Twitter Card, JSON-LD và phần <noscript> có nội dung (cho trình thu thập không chạy JavaScript).
 */
import { jsonLdFor } from './json-ld';
import type { PageMeta } from './pages';
import { OG_HEIGHT, OG_WIDTH, ogImageUrl } from './og';
import { absoluteUrl, SOCIAL_HANDLE } from './site';

export interface HeadOptions {
  readonly siteName: string;
  /** Mã ngôn ngữ trang (vi). */
  readonly lang: string;
  /** og:locale (vi_VN). */
  readonly locale: string;
  readonly noscriptNote: string;
}

const ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);
}

/** JSON trong <script>: thoát "<" để chuỗi như "</script>" trong nội dung không đóng thẻ sớm. */
export function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

function headTags(page: PageMeta, options: HeadOptions): string {
  const url = absoluteUrl(page.path);
  const image = ogImageUrl(page.path);
  const meta = (attr: 'name' | 'property', key: string, value: string) => `<meta ${attr}="${key}" content="${escapeHtml(value)}" />`;
  return [
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', options.siteName),
    meta('property', 'og:locale', options.locale),
    meta('property', 'og:title', page.title),
    meta('property', 'og:description', page.description),
    meta('property', 'og:url', url),
    meta('property', 'og:image', image),
    meta('property', 'og:image:type', 'image/png'),
    meta('property', 'og:image:width', String(OG_WIDTH)),
    meta('property', 'og:image:height', String(OG_HEIGHT)),
    meta('property', 'og:image:alt', page.title),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:site', SOCIAL_HANDLE),
    meta('name', 'twitter:title', page.title),
    meta('name', 'twitter:description', page.description),
    meta('name', 'twitter:image', image),
    `<script type="application/ld+json">${scriptJson(jsonLdFor(page, options.siteName, options.lang))}</script>`,
  ].join('\n    ');
}

function noscriptBody(page: PageMeta, options: HeadOptions): string {
  const links = page.links.map((l) => `<li><a href="${escapeHtml(absoluteUrl(l.path))}">${escapeHtml(l.name)}</a></li>`).join('');
  return [
    `<h1>${escapeHtml(page.isHome ? page.title : page.name)}</h1>`,
    `<p>${escapeHtml(page.description)}</p>`,
    page.article ? `<h2>${escapeHtml(page.article.heading)}</h2>${page.article.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}` : '',
    page.entries ? page.entries.items.map((e) => `<h2 id="${escapeHtml(e.anchor)}">${escapeHtml(e.name)}</h2><p>${escapeHtml(e.text)}</p>`).join('') : '',
    links ? `<ul>${links}</ul>` : '',
    `<p>${escapeHtml(options.noscriptNote)}</p>`,
  ].join('');
}

function replaceOnce(html: string, pattern: RegExp, replacement: string, what: string): string {
  if (!pattern.test(html)) throw new Error(`index.html thiếu ${what}`);
  return html.replace(pattern, () => replacement);
}

/** HTML của trang `page` từ index.html (giữ nguyên CSP, script, giao diện). */
export function renderPageHtml(indexHtml: string, page: PageMeta, options: HeadOptions): string {
  let html = replaceOnce(indexHtml, /<title>[^<]*<\/title>/, `<title>${escapeHtml(page.title)}</title>`, '<title>');
  html = replaceOnce(
    html,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
    'thẻ meta description',
  );
  html = replaceOnce(html, /<noscript>[\s\S]*?<\/noscript>/, `<noscript>${noscriptBody(page, options)}</noscript>`, '<noscript>');
  return replaceOnce(html, /<\/head>/, `  ${headTags(page, options)}\n  </head>`, '</head>');
}
