import { expect, test, type Page } from '@playwright/test';

/** Video bài giảng của dự án không phải ảnh: dựng từ nhật ký thí nghiệm và mô hình đang mở. */

async function canvasColors(page: Page): Promise<number> {
  return page.locator('canvas[data-aspect]').evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d')!;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const colors = new Set<number>();
    for (let i = 0; i < data.length; i += 4 * 97) colors.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
    return colors.size;
  });
}

/** Chụp cả video, 6 giây một ảnh (chỉ khi bật SCREENSHOT_DIR) để soát từng cảnh. */
async function shootAll(page: Page, prefix: string): Promise<void> {
  const shots = process.env.SCREENSHOT_DIR;
  if (!shots) return;
  const slider = page.getByRole('dialog', { name: 'Video bài giảng' }).getByRole('slider', { name: 'Vị trí trong video' });
  const max = Number(await slider.getAttribute('max'));
  for (let s = 2; s <= max; s += 6) {
    await slider.fill(String(s));
    await page.locator('canvas[data-aspect]').screenshot({ path: `${shots}/${prefix}-${String(s).padStart(3, '0')}.png` });
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('lup.language', 'vi');
    window.localStorage.setItem('lup.mode', 'expert');
  });
});

test('bảng số: video bài giảng sau khi huấn luyện, có cột quan trọng và thử dòng mới; phụ đề nói "dòng"', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./studio');
  await page.getByLabel('Tên dự án').fill('Chim cánh cụt video');
  await page.getByRole('button', { name: 'Tạo dự án Bảng số mới', exact: true }).click();
  await page.getByRole('button', { name: /Chim cánh cụt Palmer/ }).click();
  await expect(page.getByTestId('table-size')).toHaveText('344 dòng × 7 cột');
  await expect(page.getByRole('button', { name: 'Video bài giảng' })).toBeDisabled();

  await page.getByRole('radio', { name: /Hồi quy logistic/ }).check();
  await page.getByRole('button', { name: 'Huấn luyện', exact: true }).click();
  await expect(page.getByTestId('tabular-confusion')).toBeVisible();

  await page.getByRole('button', { name: 'Video bài giảng' }).click();
  const dialog = page.getByRole('dialog', { name: 'Video bài giảng' });
  await expect(dialog.getByRole('heading', { name: 'Một vài dòng của bảng' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Chấm bài kiểm tra' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Cột quan trọng nhất' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Thử với dòng mới' })).toBeVisible();
  await expect(dialog.getByText(/^Ở lần huấn luyện thứ 1, máy học bằng hồi quy logistic\.$/)).toBeVisible();
  await expect(dialog.getByText('Video có tên dự án và dữ liệu thật của bảng. Hỏi ý kiến trước khi chia sẻ.')).toBeVisible();

  await dialog.getByRole('slider', { name: 'Vị trí trong video' }).fill('30');
  expect(await canvasColors(page)).toBeGreaterThan(3);
  await shootAll(page, 'lecture-tabular-16x9');
  await dialog.locator('label', { has: page.getByRole('radio', { name: 'Dọc 9:16' }) }).click();
  await expect(dialog.locator('canvas[data-aspect="9:16"]')).toHaveAttribute('height', '1280');
  expect(await canvasColors(page)).toBeGreaterThan(3);
  await shootAll(page, 'lecture-tabular-9x16');

  const downloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Tải phụ đề .srt' }).click();
  const srt = Buffer.concat(await (await (await downloadPromise).createReadStream()).toArray()).toString('utf8');
  expect(srt.replace(/\s+/g, ' ')).toMatch(/\d+ dòng để huấn luyện/);
  expect(errors).toEqual([]);
});

test('văn bản: video bài giảng sau khi huấn luyện, có câu mẫu, túi từ và từ nghiêng về từng lớp; phụ đề nói "câu"', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./studio');
  await page.getByLabel('Tên dự án').fill('Căng tin video');
  await page.getByRole('button', { name: 'Tạo dự án Văn bản mới', exact: true }).click();
  await page.getByRole('button', { name: /Góp ý căng tin/ }).click();
  await expect(page.getByTestId('text-size')).toHaveText('80 câu · 2 nhóm');
  await expect(page.getByRole('button', { name: 'Video bài giảng' })).toBeDisabled();

  await page.getByRole('button', { name: 'Huấn luyện', exact: true }).click();
  await expect(page.getByTestId('tabular-confusion')).toBeVisible();

  await page.getByRole('button', { name: 'Video bài giảng' }).click();
  const dialog = page.getByRole('dialog', { name: 'Video bài giảng' });
  await expect(dialog.getByRole('heading', { name: 'Một vài câu thật' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Câu thành dãy số' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Từ nghiêng về từng lớp' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Thử với câu mới' })).toBeVisible();
  await expect(dialog.getByText(/^Ở lần huấn luyện thứ 1, máy học bằng Naive Bayes\.$/)).toBeVisible();
  await expect(dialog.getByText('Video có tên dự án và các câu thật của dự án. Hỏi ý kiến trước khi chia sẻ.')).toBeVisible();

  await dialog.getByRole('slider', { name: 'Vị trí trong video' }).fill('30');
  expect(await canvasColors(page)).toBeGreaterThan(3);
  await shootAll(page, 'lecture-text-16x9');
  await dialog.locator('label', { has: page.getByRole('radio', { name: 'Dọc 9:16' }) }).click();
  await expect(dialog.locator('canvas[data-aspect="9:16"]')).toHaveAttribute('height', '1280');
  await shootAll(page, 'lecture-text-9x16');

  const downloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Tải phụ đề .srt' }).click();
  const srt = Buffer.concat(await (await (await downloadPromise).createReadStream()).toArray()).toString('utf8');
  expect(srt.replace(/\s+/g, ' ')).toMatch(/\d+ câu để huấn luyện/);
  expect(errors).toEqual([]);
});

test('âm thanh: video bài giảng sau khi huấn luyện, có ảnh phổ mẫu và dải tần quan trọng; phụ đề nói "đoạn âm thanh"', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./studio');
  await page.getByLabel('Tên dự án').fill('Nhạc cụ video');
  await page.getByRole('button', { name: 'Tạo dự án Âm thanh mới', exact: true }).click();
  await page.getByRole('button', { name: /Dùng âm thanh mẫu/ }).click();
  await expect(page.getByTestId('clip-count-2')).toHaveText('16 đoạn');
  await expect(page.getByRole('button', { name: 'Video bài giảng' })).toBeDisabled();

  await page.getByRole('button', { name: 'Huấn luyện', exact: true }).click();
  await expect(page.getByTestId('tabular-confusion')).toBeVisible();

  await page.getByRole('button', { name: 'Video bài giảng' }).click();
  const dialog = page.getByRole('dialog', { name: 'Video bài giảng' });
  await expect(dialog.getByRole('heading', { name: 'Một vài đoạn âm thanh' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Âm thanh thành dãy số' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Dải tần quan trọng nhất' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Thử với âm thanh mới' })).toBeVisible();
  await expect(dialog.getByText(/^Ở lần huấn luyện thứ 1, máy học bằng hồi quy logistic\.$/)).toBeVisible();

  await dialog.getByRole('slider', { name: 'Vị trí trong video' }).fill('30');
  expect(await canvasColors(page)).toBeGreaterThan(3);
  await shootAll(page, 'lecture-audio-16x9');
  await dialog.locator('label', { has: page.getByRole('radio', { name: 'Dọc 9:16' }) }).click();
  await expect(dialog.locator('canvas[data-aspect="9:16"]')).toHaveAttribute('height', '1280');
  await shootAll(page, 'lecture-audio-9x16');

  const downloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Tải phụ đề .srt' }).click();
  const srt = Buffer.concat(await (await (await downloadPromise).createReadStream()).toArray()).toString('utf8');
  expect(srt.replace(/\s+/g, ' ')).toMatch(/\d+ đoạn âm thanh để huấn luyện/);
  expect(errors).toEqual([]);
});

test('tư thế: video bài giảng sau khi huấn luyện, có khung xương mẫu và khớp quan trọng; phụ đề nói "tư thế"', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./studio');
  await page.getByLabel('Tên dự án').fill('Thể dục video');
  await page.getByRole('button', { name: 'Tạo dự án Tư thế mới', exact: true }).click();
  await page.getByRole('button', { name: /Dùng tư thế mẫu/ }).click();
  await expect(page.getByTestId('pose-count-3')).toHaveText('15 mẫu');
  await expect(page.getByRole('button', { name: 'Video bài giảng' })).toBeDisabled();

  await page.getByRole('button', { name: 'Huấn luyện', exact: true }).click();
  await expect(page.getByTestId('tabular-confusion')).toBeVisible();

  await page.getByRole('button', { name: 'Video bài giảng' }).click();
  const dialog = page.getByRole('dialog', { name: 'Video bài giảng' });
  await expect(dialog.getByRole('heading', { name: 'Một vài tư thế' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Tư thế thành dãy số' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Khớp quan trọng nhất' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Thử với tư thế mới' })).toBeVisible();
  await expect(dialog.getByText('Video có tên dự án và khung xương của các tư thế thật (không có ảnh). Hỏi ý kiến trước khi chia sẻ.')).toBeVisible();

  await dialog.getByRole('slider', { name: 'Vị trí trong video' }).fill('30');
  expect(await canvasColors(page)).toBeGreaterThan(3);
  await shootAll(page, 'lecture-pose-16x9');
  await dialog.locator('label', { has: page.getByRole('radio', { name: 'Dọc 9:16' }) }).click();
  await expect(dialog.locator('canvas[data-aspect="9:16"]')).toHaveAttribute('height', '1280');
  await shootAll(page, 'lecture-pose-9x16');

  const downloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Tải phụ đề .srt' }).click();
  const srt = Buffer.concat(await (await (await downloadPromise).createReadStream()).toArray()).toString('utf8');
  expect(srt.replace(/\s+/g, ' ')).toMatch(/\d+ tư thế để huấn luyện/);
  expect(errors).toEqual([]);
});
