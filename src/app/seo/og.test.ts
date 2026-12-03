import vi from '@/i18n/vi.json';
import en from '@/i18n/en.json';
import { LESSONS } from '@/content/lessons';
import { ogCard, ogImageName, ogImageUrl } from './og';
import { headlineSize, ogTemplateHtml } from './og-template';
import { pageForPath, publicPages } from './pages';
import { createTranslator } from './translate';

const t = createTranslator(vi);
const page = (path: string) => pageForPath(path, t)!;

describe('tên và địa chỉ ảnh xem trước', () => {
  test('mỗi đường dẫn một tên tệp phẳng, không trùng', () => {
    expect(ogImageName('/')).toBe('trang-chu.png');
    expect(ogImageName('/bai-hoc')).toBe('bai-hoc.png');
    expect(ogImageName('/bai-hoc/ai-hoc-nham/phieu-bai-tap/')).toBe('bai-hoc--ai-hoc-nham--phieu-bai-tap.png');
    const names = publicPages(t).map((p) => ogImageName(p.path));
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) expect(n).toMatch(/^[a-z0-9-]+\.png$/);
  });

  test('địa chỉ đầy đủ trong thư mục og/', () => {
    expect(ogImageUrl('/thu-nghiem/knn')).toBe('https://vantupham.github.io/lupmachine/og/thu-nghiem--knn.png');
  });
});

describe('chữ trên ảnh', () => {
  test('trang chủ có khẩu hiệu, bài học ghi thời lượng, phiếu và thuật toán ghi loại trang', () => {
    expect(ogCard(page('/'), t)).toMatchObject({ file: 'trang-chu.png', headline: 'Tự dạy máy học ngay trên trình duyệt', kicker: 'Phòng thí nghiệm AI cho học sinh' });
    const lesson = LESSONS[2]!;
    expect(ogCard(page(`/bai-hoc/${lesson.id}`), t)).toMatchObject({ headline: lesson.title, kicker: `Bài học · ${lesson.minutes} phút` });
    expect(ogCard(page(`/bai-hoc/${lesson.id}/phieu-bai-tap`), t)).toMatchObject({ kicker: 'Phiếu bài tập in được', headline: lesson.title });
    expect(ogCard(page('/thu-nghiem/mang-no-ron'), t)).toMatchObject({ headline: 'Mạng nơ-ron mini', kicker: 'Thuật toán · minh họa từng bước' });
    expect(ogCard(page('/dao-duc'), t).footer).toBe('Miễn phí · Không cần tài khoản · Dữ liệu ở lại trên máy');
  });

  test('tiếng Anh cũng đủ chữ (không lộ khóa dịch)', () => {
    const tEn = createTranslator(en);
    for (const p of publicPages(tEn)) {
      const card = ogCard(p, tEn);
      expect(`${card.kicker} ${card.headline} ${card.footer}`).not.toMatch(/\{\{|seo\./);
    }
  });

  test('tiêu đề dài thì chữ nhỏ hơn', () => {
    expect(headlineSize('Cây quyết định')).toBeGreaterThan(headlineSize('Phiếu bài tập: Dạy máy phân biệt hình'));
    expect(headlineSize('x'.repeat(80))).toBeLessThan(headlineSize('x'.repeat(40)));
  });

  test('khuôn HTML thoát ký tự, có tài khoản @lupmachine', () => {
    const html = ogTemplateHtml({ file: 'a.png', kicker: '<b>', headline: 'A & "B"', footer: 'f' }, '@lupmachine');
    expect(html).toContain('&lt;b&gt;');
    expect(html).toContain('A &amp; &quot;B&quot;');
    expect(html).toContain('@lupmachine');
    expect(html).not.toContain('<b>');
  });
});
