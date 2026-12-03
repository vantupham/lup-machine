import { legacyHashToPath } from './legacy-hash';
import { PLAYGROUND_ALGOS } from '@/features/playground/catalog';
import { algoPath } from './paths';

describe('chuyển link cũ dạng #/… sang đường dẫn thật', () => {
  test.each([
    ['#/', '/'],
    ['#/lessons', '/bai-hoc'],
    ['#/lessons/ai-hoc-nham', '/bai-hoc/ai-hoc-nham'],
    ['#/lessons/bac-si-cay-trong/phieu-bai-tap', '/bai-hoc/bac-si-cay-trong/phieu-bai-tap'],
    ['#/playground', '/thu-nghiem'],
    ['#/playground/', '/thu-nghiem'],
    ['#/playground/knn', '/thu-nghiem/knn'],
    ['#/playground/decision-tree', '/thu-nghiem/cay-quyet-dinh'],
    ['#/about', '/gioi-thieu'],
    ['#/studio', '/studio'],
    ['#/studio/moi/anh', '/studio/moi/anh'],
    ['#/studio/abc-123/the-mo-hinh', '/studio/abc-123/the-mo-hinh'],
    ['#/dao-duc', '/dao-duc'],
  ])('%s → %s', (hash, path) => {
    expect(legacyHashToPath(hash)).toBe(path);
  });

  test('giữ nguyên tham số (?tab=…)', () => {
    expect(legacyHashToPath('#/giao-vien?tab=cham-bai')).toBe('/giao-vien?tab=cham-bai');
    expect(legacyHashToPath('#/lessons?x=1')).toBe('/bai-hoc?x=1');
  });

  test('mọi thuật toán cũ chuyển đúng trang mới', () => {
    for (const algo of PLAYGROUND_ALGOS) expect(legacyHashToPath(`#/playground/${algo}`)).toBe(algoPath(algo));
  });

  test('thuật toán không có thì vẫn chuyển (để trang mới báo không tìm thấy)', () => {
    expect(legacyHashToPath('#/playground/khong-co')).toBe('/thu-nghiem/khong-co');
  });

  test('không đụng tới neo trong trang hoặc URL không có #', () => {
    expect(legacyHashToPath('')).toBeNull();
    expect(legacyHashToPath('#main')).toBeNull();
    expect(legacyHashToPath('#')).toBeNull();
  });

  test('không phân biệt hoa thường với tên trang cũ (HashRouter cũng vậy)', () => {
    expect(legacyHashToPath('#/Lessons/ai-hoc-nham')).toBe('/bai-hoc/ai-hoc-nham');
    expect(legacyHashToPath('#/PLAYGROUND/Decision-Tree')).toBe('/thu-nghiem/cay-quyet-dinh');
    expect(legacyHashToPath('#/About')).toBe('/gioi-thieu');
  });

  test('nhiều dấu / ở đầu không thành địa chỉ trang khác (//…)', () => {
    expect(legacyHashToPath('#//evil.example/x')).toBe('/evil.example/x');
  });

  test('giữ tham số đứng trước # (…/?a=1#/lessons) khi không có tham số sau #', () => {
    expect(legacyHashToPath('#/lessons/x', '?a=1')).toBe('/bai-hoc/x?a=1');
    expect(legacyHashToPath('#/lessons/x?b=2', '?a=1')).toBe('/bai-hoc/x?b=2');
  });

  test('không nhầm đường dẫn chỉ trùng phần đầu', () => {
    expect(legacyHashToPath('#/lessonsx')).toBe('/lessonsx');
    expect(legacyHashToPath('#/aboutus')).toBe('/aboutus');
  });
});
