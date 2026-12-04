import { expect, test, type Page } from '@playwright/test';
import { ALL_FORMATS, FilePathSource, Input } from 'mediabunny';

/** Video bài giảng: dựng từ dữ liệu thật của dự án lá đậu sau khi huấn luyện bằng MobileNetV2 thật. */

async function createAndTrain(page: Page): Promise<void> {
  await page.goto('./studio');
  const photos = page.getByRole('list', { name: 'Ảnh thật (giấy phép mở)' });
  await photos.getByRole('listitem').filter({ hasText: 'Bác sĩ lá đậu' }).getByRole('button', { name: 'Tạo dự án mẫu' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Bác sĩ lá đậu/ })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: /Biến ảnh thành vector \(90 ảnh/ }).click();
  await expect(page.getByText('Tất cả ảnh đã có vector đặc trưng.')).toBeVisible({ timeout: 120_000 });
  await page.getByRole('button', { name: 'Bắt đầu huấn luyện' }).click();
  await expect(page.getByText('Xong 50 lượt học.')).toBeVisible({ timeout: 60_000 });
}

/** Canvas không trống: có nhiều hơn một màu điểm ảnh. */
async function canvasColors(page: Page): Promise<number> {
  return page.locator('canvas[data-aspect]').evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d')!;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const colors = new Set<number>();
    for (let i = 0; i < data.length; i += 4 * 97) colors.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
    return colors.size;
  });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('lup.language', 'vi');
    window.localStorage.setItem('lup.stepDetails', 'open');
  });
});

test('nút Video bài giảng chỉ bật sau khi huấn luyện; xem trước 16:9 và 9:16, tải phụ đề', async ({ page }) => {
  test.setTimeout(900_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('./studio');
  await page.getByRole('list', { name: 'Ảnh thật (giấy phép mở)' }).getByRole('listitem').filter({ hasText: 'Bác sĩ lá đậu' }).getByRole('button', { name: 'Tạo dự án mẫu' }).click();
  await expect(page.getByRole('button', { name: 'Video bài giảng' })).toBeDisabled({ timeout: 30_000 });
  await createAndTrain(page);

  await page.getByRole('button', { name: 'Video bài giảng' }).click();
  const dialog = page.getByRole('dialog', { name: 'Video bài giảng' });
  await expect(dialog).toBeVisible();
  const canvas = dialog.locator('canvas[data-aspect="16:9"]');
  await expect(canvas).toHaveAttribute('width', '1280');
  await expect(canvas).toHaveAttribute('height', '720');
  // Ảnh thu nhỏ luôn được làm mờ mặt trước khi vào video (BlazeFace thật).
  await expect(canvas).toHaveAttribute('data-thumbs', 'ready', { timeout: 60_000 });

  // Lời giảng (mức Khám phá, lời dễ hiểu) lấy số thật của dự án: 72 ảnh học, 18 ảnh kiểm tra; có cảnh chấm bài vì mô hình đang mở.
  await expect(dialog.getByRole('region', { name: 'Lời giảng và giọng đọc' })).toBeVisible();
  await expect(dialog.getByText(/máy học bài với 72 ảnh, rồi làm bài kiểm tra với 18 ảnh khác/)).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Chấm bài kiểm tra' })).toBeVisible();
  await expect(dialog.getByText(/^Chấm bài kiểm tra: máy đúng \d+ trên \d+ ảnh\.$/)).toBeVisible();
  // Soi kỹ chạy xong thì có cảnh kiểm tra ảnh trùng.
  await expect(dialog.getByRole('heading', { name: 'Có ảnh nào bị trùng không?' })).toBeVisible({ timeout: 60_000 });

  // Kéo tới giữa video: canvas có hình.
  await dialog.getByRole('slider', { name: 'Vị trí trong video' }).fill('30');
  expect(await canvasColors(page)).toBeGreaterThan(3);

  const downloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Tải phụ đề .srt' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/-bai-giang-16x9\.srt$/);
  const srt = await (await download.createReadStream()).toArray();
  const text = Buffer.concat(srt).toString('utf8');
  // Phụ đề bắt đầu sau bìa đầu video (2,5 giây không lời + 0,6 giây nghỉ giữa hai cảnh).
  expect(text.startsWith('1\n00:00:03,100 --> ')).toBe(true);
  expect(text).toContain('72 ảnh');

  const shots = process.env.SCREENSHOT_DIR;
  const shoot = async (name: string, seconds: number) => {
    if (!shots) return;
    await dialog.getByRole('slider', { name: 'Vị trí trong video' }).fill(String(seconds));
    await page.locator('canvas[data-aspect]').screenshot({ path: `${shots}/${name}.png` });
  };
  /** Mốc chụp đều 7 giây một ảnh dọc cả video (chỉ khi bật chụp ảnh): đủ để soát từng cảnh. */
  const shotTimes = async () => {
    if (!shots) return [];
    const max = Number(await dialog.getByRole('slider', { name: 'Vị trí trong video' }).getAttribute('max'));
    return Array.from({ length: Math.floor(max / 7) + 1 }, (_, i) => Math.min(max, 2 + i * 7));
  };
  for (const s of await shotTimes()) await shoot(`lecture-16x9-${String(Math.round(s)).padStart(3, '0')}`, s);
  if (shots) await dialog.getByRole('group', { name: 'Định dạng' }).locator('..').screenshot({ path: `${shots}/lecture-options.png` });

  await dialog.locator('label', { has: page.getByRole('radio', { name: 'Dọc 9:16' }) }).click();
  await expect(dialog.locator('canvas[data-aspect="9:16"]')).toHaveAttribute('height', '1280');
  expect(await canvasColors(page)).toBeGreaterThan(3);
  for (const s of await shotTimes()) await shoot(`lecture-9x16-${String(Math.round(s)).padStart(3, '0')}`, s);

  // Mức Chuyên gia có thêm "Một bước học" phát lại từ đúng lần chạy (MobileNet thật, cùng seed).
  await dialog.locator('label', { has: page.getByRole('radio', { name: 'Chuyên gia' }) }).click();
  await expect(dialog.getByRole('heading', { name: 'Một bước học' })).toBeVisible();
  await expect(dialog.getByText(/^Một bước học: máy xem một lô \d+ ảnh\./)).toBeVisible();
  await dialog.locator('label', { has: page.getByRole('radio', { name: 'Khám phá' }) }).click();
  await expect(dialog.getByRole('heading', { name: 'Máy nhìn vào đâu' })).toBeVisible({ timeout: 60_000 });
  // Bước 6: ảnh mới (ảnh Kiểm tra thật) và ảnh lạ toàn màu xám đo bằng MobileNet thật.
  await expect(dialog.getByRole('heading', { name: 'Thử với ảnh mới' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Thử làm khó máy' })).toBeVisible({ timeout: 60_000 });
  await expect(dialog.getByText(/Máy vẫn đoán .+, chắc chắn [\d,]+%\./)).toBeVisible();

  // Xuất video thật (WebCodecs H.264 trong Chromium) rồi đọc lại tệp MP4 bằng mediabunny.
  await dialog.locator('label', { has: page.getByRole('radio', { name: 'Ngang 16:9' }) }).click();
  const exportDownload = page.waitForEvent('download', { timeout: 180_000 });
  await dialog.getByRole('button', { name: 'Xuất video' }).click();
  const video = await exportDownload;
  expect(video.suggestedFilename()).toMatch(/-bai-giang-16x9\.mp4$/);
  await expect(dialog.getByText(/Đã tạo .*\.mp4 \([\d,]+ MB\)\./)).toBeVisible();
  const input = new Input({ source: new FilePathSource(await video.path()), formats: ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  expect(track?.codec).toBe('avc');
  expect(track?.displayWidth).toBe(1280);
  expect(track?.displayHeight).toBe(720);
  const seconds = await input.computeDuration();
  const shown = await dialog.getByText(/^\d+:\d{2} \/ \d+:\d{2}$/).textContent();
  const [m, s] = (shown ?? '').split(' / ')[1]!.split(':').map(Number);
  // Thời lượng tệp khớp thời lượng xem trước (đồng hồ làm tròn xuống giây, khung cuối dài 1/30 giây).
  expect(seconds).toBeGreaterThanOrEqual(m! * 60 + s!);
  expect(seconds).toBeLessThan(m! * 60 + s! + 1.05);
  console.warn(`[video] ${video.suggestedFilename()}: ${seconds.toFixed(2)} s`);
  expect(await input.getPrimaryAudioTrack()).toBeNull();
  input.dispose();

  // Thu giọng cảnh Giới thiệu bằng micro giả của Chromium (tiếng bíp), khoảng 2,5 giây.
  await page.context().grantPermissions(['camera', 'microphone']);
  await dialog.getByRole('button', { name: 'Thu giọng cảnh Giới thiệu' }).click();
  await page.waitForTimeout(2_500);
  await dialog.getByRole('button', { name: /^Dừng \(\d+ giây\)$/ }).click();
  const recorded = dialog.getByText(/^Đã thu \d+(,\d)? giây$/);
  await expect(recorded).toBeVisible({ timeout: 20_000 });
  const voiceSeconds = Number((await recorded.textContent())!.replace(/[^\d,]/g, '').replace(',', '.'));
  expect(voiceSeconds).toBeGreaterThan(1.5);
  await expect(dialog.getByText(/^Đã thu 1\/\d+ cảnh\./)).toBeVisible();
  await expect(dialog.getByText(/Video có giọng đã thu ở 1\/\d+ cảnh\./)).toBeVisible();

  // Xuất lại: tệp có dải âm thanh (AAC, hoặc Opus khi trình duyệt không có AAC).
  const voicedDownload = page.waitForEvent('download', { timeout: 180_000 });
  await expect(dialog.getByRole('button', { name: 'Xuất video' })).toBeEnabled({ timeout: 30_000 });
  await dialog.getByRole('button', { name: 'Xuất video' }).click();
  const voiced = new Input({ source: new FilePathSource(await (await voicedDownload).path()), formats: ALL_FORMATS });
  const audioTrack = await voiced.getPrimaryAudioTrack();
  // Chrome/Edge có bộ mã hóa AAC; Chromium bản Linux (CI) thì không, ứng dụng tự dùng Opus trong MP4.
  expect(['aac', 'opus']).toContain(audioTrack?.codec);
  console.warn(`[video có giọng] ${(await voiced.computeDuration()).toFixed(2)} s, âm thanh ${audioTrack?.codec}, giọng cảnh 1: ${voiceSeconds} s`);
  voiced.dispose();

  // Đóng rồi mở lại: bản thu vẫn còn (lưu trên máy).
  await dialog.getByRole('button', { name: 'Đóng' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Video bài giảng' }).click();
  await expect(dialog.getByText(/^Đã thu 1\/\d+ cảnh\./)).toBeVisible({ timeout: 20_000 });

  // Giọng máy (Piper VPBank chạy offline trong trình duyệt) đọc các cảnh chưa thu; cảnh đã thu giữ giọng thu.
  await dialog.locator('label', { has: page.getByRole('radio', { name: 'Giọng máy' }) }).click();
  const mixedNote = dialog.getByText(/^Video có giọng đã thu ở 1 cảnh và giọng máy ở (\d+) cảnh\.$/);
  await expect(mixedNote).toBeVisible({ timeout: 240_000 });
  const machineScenes = Number((await mixedNote.textContent())!.match(/giọng máy ở (\d+)/)![1]);
  expect(machineScenes).toBeGreaterThan(5);
  await expect(dialog.getByText('Giọng máy đọc cảnh này (chưa thu giọng).')).toHaveCount(machineScenes);
  // Hỏi–đáp (mặc định khi dùng giọng máy): bạn nhỏ hỏi ở đầu các cảnh chưa thu, giọng người lớn trả lời.
  await expect(dialog.getByRole('checkbox', { name: /Hỏi–đáp/ })).toBeChecked();
  await expect(dialog.getByText('Sao máy lại đoán sai vậy ạ?')).toBeVisible();
  const machineDownload = page.waitForEvent('download', { timeout: 180_000 });
  await expect(dialog.getByRole('button', { name: 'Xuất video' })).toBeEnabled({ timeout: 30_000 });
  await dialog.getByRole('button', { name: 'Xuất video' }).click();
  const machineVideo = new Input({ source: new FilePathSource(await (await machineDownload).path()), formats: ALL_FORMATS });
  const machineAudio = await machineVideo.getPrimaryAudioTrack();
  expect(['aac', 'opus']).toContain(machineAudio?.codec);
  const machineSeconds = await machineVideo.computeDuration();
  // Mọi cảnh có lời đều có giọng: âm thanh dài gần bằng cả video (trừ cảnh ghi công, cảnh kết không lời).
  expect(await machineAudio!.computeDuration()).toBeGreaterThan(machineSeconds * 0.8);
  console.warn(`[video giọng máy] ${machineSeconds.toFixed(2)} s, ${machineScenes} cảnh giọng máy, âm thanh ${machineAudio?.codec}`);
  machineVideo.dispose();
  // Kiểu trẻ em, đổi người đọc sang Quang Huy (giọng nam): đọc chậm rồi phát nhanh để giọng cao hơn; đọc lại các cảnh rồi xuất.
  await dialog.locator('label', { has: page.getByRole('checkbox', { name: /Hỏi–đáp/ }) }).click();
  await expect(dialog.getByText('Sao máy lại đoán sai vậy ạ?')).toHaveCount(0);
  await expect(dialog.getByRole('radio', { name: 'Ngọc Lan' })).toBeChecked();
  await dialog.locator('label', { has: page.getByRole('radio', { name: 'Quang Huy' }) }).click();
  await expect(dialog.getByRole('radio', { name: 'Quang Huy' })).toBeChecked();
  await dialog.locator('label', { has: page.getByRole('radio', { name: 'Trẻ em' }) }).click();
  await expect(dialog.getByText(/^Giọng máy đang đọc cảnh \d+\/\d+…$/)).toBeVisible({ timeout: 30_000 });
  await expect(mixedNote).toBeVisible({ timeout: 240_000 });
  const childDownload = page.waitForEvent('download', { timeout: 180_000 });
  await expect(dialog.getByRole('button', { name: 'Xuất video' })).toBeEnabled({ timeout: 30_000 });
  await dialog.getByRole('button', { name: 'Xuất video' }).click();
  const childVideo = new Input({ source: new FilePathSource(await (await childDownload).path()), formats: ALL_FORMATS });
  const childAudio = await childVideo.getPrimaryAudioTrack();
  expect(['aac', 'opus']).toContain(childAudio?.codec);
  const childSeconds = await childVideo.computeDuration();
  expect(await childAudio!.computeDuration()).toBeGreaterThan(childSeconds * 0.8);
  console.warn(`[video giọng máy kiểu trẻ em] ${childSeconds.toFixed(2)} s, âm thanh ${childAudio?.codec}`);
  childVideo.dispose();

  // Giọng máy đã lưu trong trình duyệt: lần sau mất mạng vẫn dùng được.
  const cached = await page.evaluate(async () => (await (await caches.open('lup-large-files')).keys()).map((r) => new URL(r.url).pathname));
  expect(cached.some((path) => path.endsWith('.onnx'))).toBe(true);
  expect(cached.some((path) => path.endsWith('.wasm'))).toBe(true);

  // Bản ngắn mạng xã hội: dọc 9:16, Full HD 1080 × 1920, vài khoảnh khắc đáng xem nhất, dưới 1 phút.
  await dialog.locator('label', { has: page.getByRole('radio', { name: 'Bản ngắn' }) }).click();
  // Bản ngắn luôn dọc 9:16: không còn lựa chọn khổ.
  await expect(dialog.getByRole('radio', { name: 'Ngang 16:9' })).toHaveCount(0);
  await expect(dialog.getByRole('radio', { name: 'Full HD' })).toBeChecked();
  // Bản ngắn mặc định có nhạc nền và hiệu ứng (tự tạo, nhỏ đi khi có lời).
  await expect(dialog.getByRole('checkbox', { name: 'Nhạc nền' })).toBeChecked();
  await expect(dialog.getByRole('heading', { name: 'Máy có tự nhận ra không?' })).toBeVisible({ timeout: 30_000 });
  await expect(dialog.getByRole('heading', { name: 'Tự thử nhé' })).toBeVisible();
  // Bản ngắn sẽ đăng công khai: phải tự xác nhận quyền riêng tư rồi mới xuất được.
  await expect(dialog.getByText('Đánh dấu đủ các mục trên để xuất bản ngắn.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Xuất video' })).toBeDisabled();
  for (const item of [/không có họ tên thật/, /đã cho phép đăng/, /đều đồng ý cho đăng/]) await dialog.getByRole('checkbox', { name: item }).check();
  // Ảnh bìa và bài đăng gợi ý (kèm ghi công đầy đủ).
  const coverDownload = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Tải ảnh bìa (.png)' }).click();
  expect((await coverDownload).suggestedFilename()).toMatch(/-ban-ngan-9x16-anh-bia\.png$/);
  const postDownload = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Tải bài đăng gợi ý (.txt)' }).click();
  const post = Buffer.concat(await (await (await postDownload).createReadStream()).toArray()).toString('utf8');
  expect(post).toContain('https://vantupham.github.io/lupmachine');
  expect(post).toContain('Ghi công');
  const shortDownload = page.waitForEvent('download', { timeout: 300_000 });
  await expect(dialog.getByRole('button', { name: 'Xuất video' })).toBeEnabled({ timeout: 240_000 });
  await dialog.getByRole('button', { name: 'Xuất video' }).click();
  const shortFile = await shortDownload;
  expect(shortFile.suggestedFilename()).toMatch(/-ban-ngan-9x16\.mp4$/);
  const shortVideo = new Input({ source: new FilePathSource(await shortFile.path()), formats: ALL_FORMATS });
  const shortTrack = await shortVideo.getPrimaryVideoTrack();
  expect([shortTrack?.displayWidth, shortTrack?.displayHeight]).toEqual([1080, 1920]);
  const shortSeconds = await shortVideo.computeDuration();
  expect(shortSeconds).toBeGreaterThan(25);
  expect(shortSeconds).toBeLessThan(75);
  console.warn(`[bản ngắn] ${shortFile.suggestedFilename()}: ${shortSeconds.toFixed(2)} s, ${shortTrack?.displayWidth}×${shortTrack?.displayHeight}`);
  shortVideo.dispose();

  await dialog.getByRole('button', { name: 'Đóng' }).click();
  expect(errors).toEqual([]);
});
