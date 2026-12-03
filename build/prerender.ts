/**
 * Sinh HTML tĩnh cho từng trang công khai lúc build (prerender nhẹ): mỗi trang `/bai-hoc/x` có tệp
 * `dist/bai-hoc/x/index.html` với tiêu đề, mô tả, canonical, Open Graph, JSON-LD và <noscript> có nội dung.
 * GitHub Pages trả các tệp này với mã 200 → máy tìm kiếm lập chỉ mục được; Zalo/Facebook đọc được thẻ meta.
 * Phần thân vẫn là ứng dụng React như cũ (không render React lúc build: cây component kéo theo TensorFlow.js, canvas).
 *
 * Cũng ghi sitemap.xml (cùng danh sách trang) và 404.html (bản sao index.html GỐC + noindex) TRƯỚC khi index.html bị thay bằng bản của trang chủ.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport, type Plugin } from 'vite';
import type { HeadOptions } from '../src/app/seo/head.ts';
import type { PageMeta } from '../src/app/seo/pages.ts';
import { writeSpaFallback } from './spa-fallback.ts';

type PrerenderEntry = typeof import('../src/app/seo/prerender-entry.ts');
export type RenderPage = (indexHtml: string, page: PageMeta, options: HeadOptions) => string;

/** Tệp HTML của một đường dẫn: '/' → index.html, '/bai-hoc/x' → bai-hoc/x/index.html. */
export function pageFile(path: string): string {
  const trimmed = path.replace(/^\/+|\/+$/g, '');
  return trimmed === '' ? 'index.html' : `${trimmed}/index.html`;
}

/** Ghi mọi trang vào outDir từ index.html đã build; trả về danh sách tệp đã ghi (tương đối). */
export function writePrerenderedPages(outDir: string, pages: readonly PageMeta[], options: HeadOptions, render: RenderPage): string[] {
  const indexHtml = readFileSync(join(outDir, 'index.html'), 'utf8');
  return pages.map((page) => {
    const file = pageFile(page.path);
    const target = join(outDir, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, render(indexHtml, page, options));
    return file;
  });
}

export function prerenderPlugin(): Plugin {
  let outDir = 'dist';
  return {
    name: 'lup-prerender',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    async closeBundle() {
      // Thứ tự quan trọng: 404.html lấy từ index.html gốc (chưa có thẻ của trang chủ).
      writeSpaFallback(outDir);
      const entry = fileURLToPath(new URL('../src/app/seo/prerender-entry.ts', import.meta.url));
      const { module } = await runnerImport<PrerenderEntry>(entry, { configFile: false, logLevel: 'warn' });
      const { pages, options } = module.prerenderData();
      writePrerenderedPages(outDir, pages, options, module.renderPageHtml);
      writeFileSync(join(outDir, module.SITEMAP_FILE), module.renderSitemap(pages));
    },
  };
}
