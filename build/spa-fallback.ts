/**
 * GitHub Pages không có rewrite cho ứng dụng một trang: mở thẳng `/lupmachine/bai-hoc/x` (chưa có tệp tĩnh)
 * thì GitHub trả `404.html`. Ta sinh 404.html = index.html để app vẫn mở đúng trang (React Router đọc URL).
 * Thêm `noindex`: trang nào đi qua đường này (dự án của học sinh, đường dẫn sai) không được máy tìm kiếm lưu.
 * Trang công khai (bài học, thuật toán…) sẽ có index.html tạo sẵn riêng (prerender, PR SEO S3) nên không đi qua
 * 404.html; trước khi có S3 thì mọi trang sâu đều qua đây — vẫn chạy bình thường, chỉ chưa được lập chỉ mục.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

export const FALLBACK_FILE = '404.html';
const NOINDEX = '<meta name="robots" content="noindex" />';

export function toFallbackHtml(indexHtml: string): string {
  if (!indexHtml.includes('</head>')) throw new Error('index.html không có thẻ </head> để chèn noindex');
  return indexHtml.replace('</head>', `${NOINDEX}</head>`);
}

export function writeSpaFallback(outDir: string): void {
  const index = readFileSync(join(outDir, 'index.html'), 'utf8');
  writeFileSync(join(outDir, FALLBACK_FILE), toFallbackHtml(index));
}

export function spaFallbackPlugin(): Plugin {
  let outDir = 'dist';
  return {
    name: 'lup-spa-fallback',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      writeSpaFallback(outDir);
    },
  };
}
