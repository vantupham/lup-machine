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
