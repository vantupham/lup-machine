/**
 * Dựng ảnh xem trước chia sẻ (Open Graph 1200×630) cho mọi trang công khai vào public/og/, bằng Chromium của
 * Playwright (có sẵn trong dự án). Chạy lại khi thêm/sửa trang công khai, tên bài, chữ seo.og.* trong vi.json:
 *   node scripts/build-og-images.mjs
 * Kiểm thử src/app/seo/og-files.test.ts báo lỗi nếu thiếu ảnh hoặc còn ảnh cũ không dùng.
 * Chạy từ PowerShell trên Windows (Git Bash có thể nạp hai bản React/Vite).
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { runnerImport } from 'vite';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { module } = await runnerImport(join(ROOT, 'src', 'app', 'seo', 'prerender-entry.ts'), { configFile: false, logLevel: 'warn' });
const { cards, handle, outDir, width, height } = module.ogImageJobs();
const OUT = join(ROOT, 'public', outDir);

mkdirSync(OUT, { recursive: true });
// Xóa ảnh cũ (trang đã đổi tên hoặc bỏ) để không thừa tệp.
for (const file of readdirSync(OUT)) if (file.endsWith('.png')) rmSync(join(OUT, file));

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  for (const card of cards) {
    await page.setContent(module.ogTemplateHtml(card, handle));
    await page.evaluate(() => document.fonts.ready);
    writeFileSync(join(OUT, card.file), await page.screenshot({ type: 'png' }));
    console.log(`${outDir}/${card.file}`);
  }
} finally {
  await browser.close();
}
