import { expect, test } from '@playwright/test';

/** URL thật (không còn #/…): mở thẳng, tải lại, và link cũ đã chia sẻ vẫn tới đúng trang. */

test('link cũ #/lessons/… chuyển sang /bai-hoc/… và mở đúng bài', async ({ page }) => {
  await page.goto('./#/lessons/ai-hoc-nham');
  await expect(page).toHaveURL(/\/lupmachine\/bai-hoc\/ai-hoc-nham$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tạo dự án mẫu cho bài này' })).toBeVisible();
});

test('link cũ #/playground/decision-tree chuyển sang /thu-nghiem/cay-quyet-dinh', async ({ page }) => {
  await page.goto('./#/playground/decision-tree');
  await expect(page).toHaveURL(/\/lupmachine\/thu-nghiem\/cay-quyet-dinh$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Cây quyết định' })).toBeVisible();
});

test('link cũ giữ tham số: #/giao-vien?tab=cham-bai', async ({ page }) => {
  await page.goto('./#/giao-vien?tab=cham-bai');
  await expect(page).toHaveURL(/\/lupmachine\/giao-vien\?tab=cham-bai$/);
});

test('mở thẳng và tải lại một trang sâu vẫn chạy, giao diện và biểu tượng tải đúng', async ({ page }) => {
  const failed: string[] = [];
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().endsWith('/bai-hoc/bac-si-cay-trong/phieu-bai-tap')) failed.push(r.url());
  });
  await page.goto('./bai-hoc/bac-si-cay-trong/phieu-bai-tap');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(failed).toEqual([]);
});

test('bấm điều hướng đổi URL thật, nút Quay lại hoạt động', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Thuật toán' }).click();
  await expect(page).toHaveURL(/\/lupmachine\/thu-nghiem$/);
  await page.getByRole('link', { name: /Cây quyết định/ }).click();
  await expect(page).toHaveURL(/\/lupmachine\/thu-nghiem\/cay-quyet-dinh$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/lupmachine\/thu-nghiem$/);
});

test('trang tạo sẵn (prerender): tiêu đề, canonical, JSON-LD đúng; có / cuối vẫn chạy; không lỗi CSP', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text());
  });
  page.on('pageerror', (e) => problems.push(String(e)));

  // Kiểm tra HTML gốc từ máy chủ (trước khi JavaScript chạy) — đây là thứ máy tìm kiếm và Zalo/Facebook đọc.
  const response = await page.request.get('./bai-hoc/ai-hoc-nham/');
  expect(response.status()).toBe(200);
  const html = await response.text();
  expect(html).toContain('<title>AI học nhầm điều gì? – LUP Machine</title>');
  expect(html).toContain('<link rel="canonical" href="https://vantupham.github.io/lupmachine/bai-hoc/ai-hoc-nham/" />');
  expect(html).toContain('"@type":"LearningResource"');
  expect(html).not.toContain('noindex');

  await page.goto('./bai-hoc/ai-hoc-nham/');
  await expect(page.getByRole('button', { name: 'Tạo dự án mẫu cho bài này' })).toBeVisible();
  await expect(page).toHaveTitle('AI học nhầm điều gì? – LUP Machine');

  await page.getByRole('link', { name: /Phiếu bài tập/ }).first().click();
  await expect(page).toHaveTitle('Phiếu bài tập: AI học nhầm điều gì? – LUP Machine');
  expect(problems).toEqual([]);
});

test('sitemap.xml và tệp xác minh Google Search Console được phục vụ', async ({ page }) => {
  const sitemap = await page.request.get('./sitemap.xml');
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect(xml).toContain('<loc>https://vantupham.github.io/lupmachine/bai-hoc/ai-hoc-nham/</loc>');
  expect(xml).not.toMatch(/\/studio\/[^/<]+\//);
  const verification = await page.request.get('./google2af940904a377061.html');
  expect(verification.status()).toBe(200);
  expect(await verification.text()).toBe('google-site-verification: google2af940904a377061.html');
});

test('ảnh xem trước chia sẻ của trang được phục vụ đúng (PNG)', async ({ page }) => {
  const html = await (await page.request.get('./thu-nghiem/knn/')).text();
  const image = /<meta property="og:image" content="https:\/\/vantupham\.github\.io\/lupmachine\/(og\/[^"]+\.png)"/.exec(html)?.[1];
  expect(image).toBe('og/thu-nghiem--knn.png');
  const response = await page.request.get(`./${image}`);
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('image/png');
});
