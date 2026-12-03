import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prerenderData, renderPageHtml } from '../../src/app/seo/prerender-entry';
import { pageFile, writePrerenderedPages } from '../../build/prerender';

const INDEX = '<!doctype html><html lang="vi"><head><meta name="description" content="x" /><title>LUP Machine</title></head><body><noscript>JS</noscript><div id="root"></div></body></html>';

describe('prerender lúc build', () => {
  test('đường dẫn → tệp index.html trong thư mục cùng tên', () => {
    expect(pageFile('/')).toBe('index.html');
    expect(pageFile('/bai-hoc')).toBe('bai-hoc/index.html');
    expect(pageFile('/bai-hoc/ai-hoc-nham/phieu-bai-tap')).toBe('bai-hoc/ai-hoc-nham/phieu-bai-tap/index.html');
  });

  test('ghi đủ mọi trang, mỗi tệp có tiêu đề riêng; trang chủ thay index.html', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lup-prerender-'));
    writeFileSync(join(dir, 'index.html'), INDEX);
    const { pages, options } = prerenderData();
    const files = writePrerenderedPages(dir, pages, options, renderPageHtml);
    expect(files).toHaveLength(pages.length);
    expect(files[0]).toBe('index.html');
    for (const [i, file] of files.entries()) {
      expect(existsSync(join(dir, file))).toBe(true);
      expect(readFileSync(join(dir, file), 'utf8')).toContain(`<title>${pages[i]!.title.replace(/"/g, '&quot;')}</title>`);
    }
    expect(readFileSync(join(dir, 'index.html'), 'utf8')).toContain('"@type":"Organization"');
  });
});
