import type { SceneVisual } from '../lecture-script';
import { ambientScale, calloutPop, sceneCallout, stepTheme, sweepAt, transitionFor, transitionMotion, TRANSITION_SECONDS } from './frame-style';

/** Độ tương phản WCAG giữa hai màu #rrggbb. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe('màu theo bước', () => {
  const steps = [null, 1, 2, 3, 4, 5, 6] as const;

  test('mỗi bước một màu nhấn riêng', () => {
    expect(new Set(steps.map((s) => stepTheme(s).accent)).size).toBe(steps.length);
  });

  test('chữ trắng trên màu nhấn và chữ đậm trên nền đạt tương phản ≥ 4,5:1 (đọc được trên điện thoại)', () => {
    for (const step of steps) {
      const theme = stepTheme(step);
      expect(contrast('#ffffff', theme.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrast('#1b2433', theme.bgTop)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.accent, theme.bgBottom)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('chuyển cảnh', () => {
  test('cảnh liền nhau vào theo kiểu khác nhau', () => {
    const kinds = [0, 1, 2, 3, 4].map(transitionFor);
    expect(new Set(kinds.slice(0, 4)).size).toBe(4);
    expect(kinds[4]).toBe(kinds[0]);
    expect(transitionFor(-1)).toBe(kinds[3]);
  });

  test.each(['slide', 'rise', 'zoom', 'fade'] as const)('%s: bắt đầu mờ, kết thúc đứng yên rõ nét', (kind) => {
    const start = transitionMotion(kind, 0, 1280, 720);
    const end = transitionMotion(kind, TRANSITION_SECONDS, 1280, 720);
    // Không bắt đầu trống trơn: khung đầu cảnh vẫn thấy mờ nội dung.
    expect(start.alpha).toBeCloseTo(0.3);
    expect(end).toEqual({ dx: 0, dy: 0, scale: 1, alpha: 1 });
    expect(transitionMotion(kind, 99, 1280, 720)).toEqual(end);
  });

  test('dải màu quét qua rồi biến mất', () => {
    expect(sweepAt(0)?.alpha).toBeCloseTo(0.85);
    expect(sweepAt(TRANSITION_SECONDS / 2)!.left).toBeGreaterThan(sweepAt(0)!.left);
    expect(sweepAt(TRANSITION_SECONDS)).toBeNull();
    expect(sweepAt(-1)).toBeNull();
  });

  test('phóng chậm 0 → 2% suốt cảnh', () => {
    expect(ambientScale(0)).toBe(1);
    expect(ambientScale(1)).toBeCloseTo(1.02);
    expect(ambientScale(5)).toBeCloseTo(1.02);
  });
});

describe('con số chính', () => {
  const metrics = (test: number | null) => [{ epoch: 1, trainLoss: 1, trainAccuracy: 0.95, testLoss: 1, testAccuracy: test }];

  test.each<[string, SceneVisual, string | null]>([
    ['điểm kiểm tra làm tròn như nhãn khác', { kind: 'training', metrics: metrics(0.722), epochs: 50 }, 'testScore 72%'],
    ['chưa có kiểm tra thì dùng điểm đã học', { kind: 'training', metrics: metrics(null), epochs: 50 }, 'trainScore 95%'],
    ['99,7% không thành 100%', { kind: 'new-image', imageId: 'a', classNames: ['A', 'B'], actual: 0, probabilities: [0.997, 0.003] }, 'sure 99%'],
    ['57% đúng là 57% (không lệch do số thực)', { kind: 'new-image', imageId: 'a', classNames: ['A', 'B'], actual: 0, probabilities: [0.57, 0.43] }, 'sure 57%'],
    ['29% đúng là 29%', { kind: 'odd-image', classNames: ['A', 'B'], gray: 128, probabilities: [0.29, 0.71 - 0.42] }, 'stillGuess 29%'],
    ['58,9% hiện 59% (khớp thanh xác suất cùng khung)', { kind: 'odd-image', classNames: ['A', 'B'], gray: 128, probabilities: [0.589, 0.411] }, 'stillGuess 59%'],
    ['0,3% không thành 0%', { kind: 'odd-image', classNames: ['A', 'B'], gray: 128, probabilities: [0.003, 0.002] }, 'stillGuess 1%'],
    ['ảnh lạ', { kind: 'odd-image', classNames: ['A', 'B'], gray: 128, probabilities: [0.3, 0.7] }, 'stillGuess 70%'],
    ['đúng / tổng từ ma trận', { kind: 'evaluation', classNames: ['A', 'B'], matrix: [[5, 1], [2, 4]], findings: [] }, 'correct 9/12'],
    ['một lần thử thì không so', { kind: 'experiments', runs: [{ number: 1, testAccuracy: 0.6 }] }, null],
    ['nhiều lần thử: cao nhất', { kind: 'experiments', runs: [{ number: 1, testAccuracy: 0.6 }, { number: 2, testAccuracy: 0.72 }] }, 'best 72%'],
    ['số ảnh', { kind: 'data', classes: [{ name: 'A', train: 1000, test: 200 }], thumbs: [] }, 'images 1.200'],
    ['cảnh khác không có', { kind: 'outro' }, null],
  ])('%s', (_name, visual, expected) => {
    const callout = sceneCallout(visual, 'vi');
    expect(callout ? `${callout.key} ${callout.value}` : null).toBe(expected);
  });

  test('nhãn bật lên rồi đứng yên', () => {
    expect(calloutPop(0)).toBe(0);
    expect(calloutPop(0.15 + 0.15 * 0.6)).toBeCloseTo(1.15);
    expect(calloutPop(0.5)).toBe(1);
  });
});
