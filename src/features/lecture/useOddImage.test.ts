import { renderHook, waitFor } from '@testing-library/react';
import { grayImage, useOddImage } from './useOddImage';

const loader = vi.hoisted(() => ({
  loadFeatureExtractor: vi.fn(async () => ({ extract: async () => [Float32Array.from([1, 0])] })),
}));
vi.mock('@/features/studio/image/feature-loader.browser', () => loader);

const params = { numClasses: 2, dim: 2, weights: Float32Array.from([2, 0, 0, 1]), bias: Float32Array.from([0, 0]) };

describe('useOddImage', () => {
  test('ảnh xám: mọi điểm cùng một giá trị, đủ 224 × 224', () => {
    const img = grayImage(100);
    expect(img.width).toBe(224);
    expect(img.data.length).toBe(224 * 224 * 4);
    expect([img.data[0], img.data[1], img.data[2], img.data[3]]).toEqual([100, 100, 100, 255]);
  });

  test('tính xác suất thật từ trọng số; trả về CÙNG một đối tượng qua các lần render (không gây vòng render)', async () => {
    const { result, rerender } = renderHook(({ p }) => useOddImage(p), { initialProps: { p: params } });
    expect(result.current.phase).toBe('loading');
    await waitFor(() => expect(result.current.phase).toBe('ready'));
    const first = result.current.oddImage;
    expect(first?.probabilities[0]).toBeCloseTo(Math.exp(2) / (Math.exp(2) + 1), 9);
    rerender({ p: params });
    rerender({ p: params });
    expect(result.current.oddImage).toBe(first);
    expect(loader.loadFeatureExtractor).toHaveBeenCalledTimes(1);
  });

  test('không có mô hình khớp thì không đo', () => {
    const { result } = renderHook(() => useOddImage(null));
    expect(result.current).toEqual({ phase: 'ready', oddImage: null });
  });
});
