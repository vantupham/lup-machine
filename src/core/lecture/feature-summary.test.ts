import { nearestSameClassRate, summarizeFeatures } from './feature-summary';

/** Hai cụm rõ ràng: lớp 0 quanh (1, 0, 0…), lớp 1 quanh (0, 1, 0…), thêm nhiễu nhỏ cố định. */
function clusters(perClass: number): { id: string; label: number; vector: Float32Array }[] {
  const out: { id: string; label: number; vector: Float32Array }[] = [];
  for (let label = 0; label < 2; label++) {
    for (let i = 0; i < perClass; i++) {
      const v = new Float32Array(8);
      v[label] = 1;
      v[2 + (i % 6)] = 0.05 * (i + 1);
      out.push({ id: `${label}-${i}`, label, vector: v });
    }
  }
  return out;
}

describe('nearestSameClassRate', () => {
  test('hai cụm tách rõ: ảnh giống nhất luôn cùng lớp', () => {
    expect(nearestSameClassRate(clusters(5))).toBe(1);
  });

  test('ảnh giống nhất khác lớp thì không tính; dưới 2 ảnh thì không có số', () => {
    const items = [
      { id: 'a', label: 0, vector: Float32Array.from([1, 0]) },
      { id: 'b', label: 1, vector: Float32Array.from([0.99, 0.01]) },
      { id: 'c', label: 1, vector: Float32Array.from([0, 1]) },
    ];
    // a gần b (khác lớp), b gần a (khác lớp), c gần b (cùng lớp): 1/3.
    expect(nearestSameClassRate(items)).toBeCloseTo(1 / 3, 9);
    expect(nearestSameClassRate(items.slice(0, 1))).toBeNull();
  });
});

describe('summarizeFeatures', () => {
  test('toạ độ 2D chuẩn hoá về [0, 1], hai cụm nằm hai phía', () => {
    const summary = summarizeFeatures(clusters(5))!;
    expect(summary.points).toHaveLength(10);
    for (const p of summary.points) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(1);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(1);
    }
    const meanX = (label: number) => summary.points.filter((p) => p.label === label).reduce((s, p) => s + p.x, 0) / 5;
    expect(Math.abs(meanX(0) - meanX(1))).toBeGreaterThan(0.5);
    expect(summary.explained[0]).toBeGreaterThan(0.5);
    expect(summary.nearestSameClass).toBe(1);
  });

  test('cùng dữ liệu cho cùng kết quả (video xuất lại không đổi)', () => {
    expect(summarizeFeatures(clusters(4))).toEqual(summarizeFeatures(clusters(4)));
  });

  test('ít hơn 3 ảnh thì không vẽ bản đồ', () => {
    expect(summarizeFeatures(clusters(1))).toBeNull();
  });
});
