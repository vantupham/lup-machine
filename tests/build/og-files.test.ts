import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import vi from '../../src/i18n/vi.json';
import { OG_DIR, OG_HEIGHT, OG_WIDTH, ogImageName } from '../../src/app/seo/og';
import { publicPages } from '../../src/app/seo/pages';
import { createTranslator } from '../../src/app/seo/translate';

const DIR = join(process.cwd(), 'public', OG_DIR);
const PNG_SIGNATURE = '89504e470d0a1a0a';
const MAX_BYTES = 300 * 1024;

/** Kích thước ảnh PNG đọc từ khối IHDR (byte 16–23). */
function pngSize(bytes: Buffer): { width: number; height: number } {
  expect(bytes.subarray(0, 8).toString('hex')).toBe(PNG_SIGNATURE);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe('ảnh xem trước đã dựng trong public/og (node scripts/build-og-images.mjs)', () => {
  const expected = publicPages(createTranslator(vi)).map((p) => ogImageName(p.path)).sort();

  test('đúng một ảnh cho mỗi trang công khai, không thiếu, không thừa ảnh cũ', () => {
    expect(existsSync(DIR)).toBe(true);
    expect(readdirSync(DIR).filter((f) => f.endsWith('.png')).sort()).toEqual(expected);
  });

  test.each(expected)('%s: PNG 1200×630, dưới 300 KB (Facebook/Zalo tải nhanh)', (file) => {
    const bytes = readFileSync(join(DIR, file));
    expect(pngSize(bytes)).toEqual({ width: OG_WIDTH, height: OG_HEIGHT });
    expect(bytes.length).toBeLessThan(MAX_BYTES);
  });
});
