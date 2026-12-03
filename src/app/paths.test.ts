import { PLAYGROUND_ALGOS, algoFromSlug, ALGO_SLUGS } from '@/features/playground/catalog';
import { algoPath, lessonPath, PATHS, worksheetPath } from './paths';

describe('đường dẫn các trang', () => {
  test('tiếng Việt không dấu, chữ thường, không khoảng trắng', () => {
    const all = [...Object.values(PATHS), ...PLAYGROUND_ALGOS.map(algoPath), lessonPath('ai-hoc-nham'), worksheetPath('ai-hoc-nham')];
    for (const p of all) expect(p).toMatch(/^\/[a-z0-9/-]*$/);
  });

  test('bài học và phiếu bài tập', () => {
    expect(lessonPath('ai-hoc-nham')).toBe('/bai-hoc/ai-hoc-nham');
    expect(worksheetPath('ai-hoc-nham')).toBe('/bai-hoc/ai-hoc-nham/phieu-bai-tap');
  });

  test('mỗi thuật toán có slug riêng và đọc ngược lại đúng', () => {
    const slugs = PLAYGROUND_ALGOS.map((a) => ALGO_SLUGS[a]);
    expect(new Set(slugs).size).toBe(PLAYGROUND_ALGOS.length);
    for (const algo of PLAYGROUND_ALGOS) expect(algoFromSlug(ALGO_SLUGS[algo])).toBe(algo);
  });

  test('slug lạ hoặc thiếu thì không ra thuật toán nào', () => {
    expect(algoFromSlug('khong-co')).toBeUndefined();
    expect(algoFromSlug(undefined)).toBeUndefined();
    // id cũ (tiếng Anh) không còn là đường dẫn, trừ khi trùng slug mới (knn, gradient-descent).
    expect(algoFromSlug('decision-tree')).toBeUndefined();
  });
});
