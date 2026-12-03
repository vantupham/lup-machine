import vi from '@/i18n/vi.json';
import en from '@/i18n/en.json';
import { LESSONS } from '@/content/lessons';
import { PLAYGROUND_ALGOS } from '@/features/playground/catalog';
import { MAX_DESCRIPTION, pageForPath, publicPages } from './pages';
import { createTranslator } from './translate';

const t = createTranslator(vi);
const pages = publicPages(t);

describe('danh sách trang công khai', () => {
  test('đủ trang: chủ, 8 mục, mỗi bài học 2 trang (bài + phiếu), mỗi thuật toán 1 trang', () => {
    expect(pages).toHaveLength(1 + 8 + LESSONS.length * 2 + PLAYGROUND_ALGOS.length);
    expect(pages[0]!.isHome).toBe(true);
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length);
  });

  test('không có trang dự án riêng của học sinh', () => {
    expect(pages.filter((p) => p.path.startsWith('/studio/'))).toEqual([]);
  });

  test.each([
    ['vi', vi],
    ['en', en],
  ])('tiêu đề và mô tả (%s) vừa độ dài hiển thị trên Google, không trùng nhau', (_lang, dict) => {
    const all = publicPages(createTranslator(dict));
    for (const p of all) {
      expect(p.title.length, p.path).toBeLessThanOrEqual(80);
      expect(p.description.length, p.path).toBeGreaterThanOrEqual(70);
      expect(p.description.length, p.path).toBeLessThanOrEqual(MAX_DESCRIPTION);
      expect(p.title).not.toMatch(/\{\{/);
      expect(p.description).not.toMatch(/\{\{/);
    }
    expect(new Set(all.map((p) => p.title)).size).toBe(all.length);
    expect(new Set(all.map((p) => p.description)).size).toBe(all.length);
  });

  test('trang con có "– LUP Machine" trong tiêu đề, breadcrumb bắt đầu từ trang chủ và kết thúc ở chính nó', () => {
    for (const p of pages.slice(1)) {
      expect(p.title.endsWith(' – LUP Machine')).toBe(true);
      expect(p.breadcrumbs[0]).toEqual({ name: 'Trang chủ', path: '/' });
      expect(p.breadcrumbs.at(-1)!.path).toBe(p.path);
    }
  });

  test('bài học: mô tả có thời lượng, liên kết tới phiếu bài tập', () => {
    const lesson = LESSONS[0]!;
    const page = pageForPath(`/bai-hoc/${lesson.id}`, t)!;
    expect(page.name).toBe(lesson.title);
    expect(page.description).toContain(`${lesson.minutes} phút`);
    expect(page.links).toEqual([{ name: `Phiếu bài tập: ${lesson.title}`, path: `/bai-hoc/${lesson.id}/phieu-bai-tap` }]);
    expect(page.learning).toEqual({ resourceType: 'lesson plan', minutes: lesson.minutes, ccBy: true });
  });

  test('mô tả bài học quá dài thì bỏ câu thời lượng, giữ nguyên tóm tắt', () => {
    const long = LESSONS.find((l) => l.summary.length > MAX_DESCRIPTION - 40)!;
    expect(pageForPath(`/bai-hoc/${long.id}`, t)!.description).toBe(long.summary);
  });

  test('trang chủ liên kết tới 8 mục; trang Bài học liên kết tới mọi bài', () => {
    expect(pages[0]!.links.map((l) => l.path)).toEqual(['/studio', '/bai-hoc', '/thu-nghiem', '/dao-duc', '/giao-vien', '/gioi-thieu', '/thuat-ngu', '/hoi-dap']);
    expect(pageForPath('/bai-hoc', t)!.links).toHaveLength(LESSONS.length);
    expect(pageForPath('/thu-nghiem', t)!.links).toHaveLength(PLAYGROUND_ALGOS.length);
  });

  test('tìm trang theo đường dẫn, bỏ qua dấu / cuối; trang riêng hoặc lạ → undefined', () => {
    expect(pageForPath('/', t)?.isHome).toBe(true);
    expect(pageForPath('/thu-nghiem/knn/', t)?.name).toBe('k láng giềng gần nhất (k-NN)');
    expect(pageForPath('/studio/abc-123', t)).toBeUndefined();
    expect(pageForPath('/khong-co', t)).toBeUndefined();
  });
});
