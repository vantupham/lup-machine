import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FALLBACK_FILE, toFallbackHtml, writeSpaFallback } from '../../build/spa-fallback';

const INDEX = '<!doctype html><html lang="vi"><head><meta charset="UTF-8" /><title>LUP Machine</title></head><body><div id="root"></div></body></html>';

describe('404.html cho GitHub Pages', () => {
  test('giữ nguyên trang, chỉ thêm noindex trong <head>', () => {
    const html = toFallbackHtml(INDEX);
    expect(html).toContain('<meta name="robots" content="noindex" />');
    expect(html.indexOf('noindex')).toBeLessThan(html.indexOf('</head>'));
    expect(html.replace('<meta name="robots" content="noindex" />', '')).toBe(INDEX);
  });

  test('báo lỗi rõ ràng nếu index.html không có </head>', () => {
    expect(() => toFallbackHtml('<html></html>')).toThrow(/head/);
  });

  test('ghi 404.html cạnh index.html trong thư mục build', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lup-fallback-'));
    writeFileSync(join(dir, 'index.html'), INDEX);
    writeSpaFallback(dir);
    expect(FALLBACK_FILE).toBe('404.html');
    expect(existsSync(join(dir, '404.html'))).toBe(true);
    expect(readFileSync(join(dir, '404.html'), 'utf8')).toBe(toFallbackHtml(INDEX));
  });
});
