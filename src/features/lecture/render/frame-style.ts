/**
 * Cho video bớt "một màu": mỗi bước của Studio một tông màu riêng, cảnh vào bằng chuyển động khác nhau,
 * hình luôn chuyển động nhẹ, và một "con số chính" nổi bật ở góc thanh tiêu đề.
 * Tệp chỉ chứa phép tính (không vẽ) nên kiểm thử được; render-frame dùng kết quả để vẽ.
 */
import type { LectureStep, SceneVisual } from '../lecture-script';

export interface StepTheme {
  /** Nền chuyển màu từ trên xuống. */
  readonly bgTop: string;
  readonly bgBottom: string;
  /** Màu nhấn (nhãn bước, vạch tiến độ, dải chuyển cảnh); chữ trắng trên màu này đạt tương phản ≥ 4,5:1. */
  readonly accent: string;
  /** Màu các mảng trang trí mờ ở góc. */
  readonly glow: string;
}

const THEMES: Readonly<Record<LectureStep | 'none', StepTheme>> = {
  none: { bgTop: '#fbf7ef', bgBottom: '#fffdf8', accent: '#4338ca', glow: '#6366f1' },
  1: { bgTop: '#eaf1ff', bgBottom: '#f8fbff', accent: '#1d4ed8', glow: '#3b82f6' }, // Dữ liệu: xanh dương
  2: { bgTop: '#e6f7f1', bgBottom: '#f6fffb', accent: '#0f766e', glow: '#14b8a6' }, // Kiểm tra: xanh ngọc
  3: { bgTop: '#f1ebff', bgBottom: '#fbf9ff', accent: '#6d28d9', glow: '#8b5cf6' }, // Biểu diễn: tím
  4: { bgTop: '#fff1e4', bgBottom: '#fffaf4', accent: '#c2410c', glow: '#f97316' }, // Huấn luyện: cam
  5: { bgTop: '#ffedf1', bgBottom: '#fff8f9', accent: '#be123c', glow: '#f43f5e' }, // Đánh giá: hồng đỏ
  6: { bgTop: '#e8f8ec', bgBottom: '#f7fff9', accent: '#15803d', glow: '#22c55e' }, // Sử dụng: xanh lá
};

export function stepTheme(step: LectureStep | null): StepTheme {
  return THEMES[step ?? 'none'];
}

// ─────────────────────────────── chuyển cảnh ───────────────────────────────

/** Thời gian chuyển cảnh (giây): đủ thấy, không làm chậm lời giảng. */
export const TRANSITION_SECONDS = 0.45;

export type TransitionKind = 'slide' | 'rise' | 'zoom' | 'fade';
const TRANSITIONS: readonly TransitionKind[] = ['slide', 'rise', 'zoom', 'fade'];

/** Cảnh liền nhau dùng kiểu vào khác nhau. */
export function transitionFor(sceneIndex: number): TransitionKind {
  return TRANSITIONS[((sceneIndex % TRANSITIONS.length) + TRANSITIONS.length) % TRANSITIONS.length]!;
}

export interface Motion {
  readonly dx: number;
  readonly dy: number;
  readonly scale: number;
  readonly alpha: number;
}

const easeOut = (t: number): number => 1 - (1 - t) ** 3;

/** Độ rõ lúc cảnh vừa vào: không bắt đầu từ 0 để khung đầu cảnh (và khung đầu video, ảnh bìa) không trống trơn. */
const START_ALPHA = 0.3;

/** Biến đổi nội dung cảnh sau `elapsed` giây kể từ đầu cảnh (hết chuyển cảnh thì về đứng yên). */
export function transitionMotion(kind: TransitionKind, elapsed: number, width: number, height: number): Motion {
  const e = easeOut(Math.min(1, Math.max(0, elapsed / TRANSITION_SECONDS)));
  const rest = 1 - e;
  const alpha = START_ALPHA + (1 - START_ALPHA) * e;
  switch (kind) {
    case 'slide':
      return { dx: rest * width * 0.08, dy: 0, scale: 1, alpha };
    case 'rise':
      return { dx: 0, dy: rest * height * 0.06, scale: 1, alpha };
    case 'zoom':
      return { dx: 0, dy: 0, scale: 0.92 + 0.08 * e, alpha };
    case 'fade':
      return { dx: 0, dy: 0, scale: 1, alpha };
  }
}

/** Dải màu quét ngang khung lúc vừa chuyển cảnh: vị trí mép trái (0–1 theo bề rộng) và độ đậm; null khi đã quét xong. */
export function sweepAt(elapsed: number): { readonly left: number; readonly alpha: number } | null {
  const t = elapsed / TRANSITION_SECONDS;
  if (t < 0 || t >= 1) return null;
  return { left: -0.35 + 1.35 * easeOut(t), alpha: 0.85 * (1 - t) };
}

/** Phóng to rất chậm suốt cảnh (kiểu "Ken Burns"): hình không bao giờ đứng yên hẳn (tối đa 2%, cắt theo vùng hình). */
export function ambientScale(progress: number): number {
  return 1 + 0.02 * Math.min(1, Math.max(0, progress));
}

// ─────────────────────────────── con số chính ───────────────────────────────

/** Con số chính của cảnh, hiện thành nhãn nổi ở thanh tiêu đề (khóa i18n và giá trị). */
export interface Callout {
  readonly key: 'testScore' | 'trainScore' | 'correct' | 'sure' | 'stillGuess' | 'best' | 'images' | 'r2';
  readonly value: string;
}

/**
 * Phần trăm nguyên làm tròn như các nhãn khác trong cùng khung (58,9% → 59%, khớp thanh xác suất bên dưới),
 * nhưng không bao giờ hiện 100% khi máy chưa chắc tuyệt đối (99,7% → 99%) hay 0% khi vẫn còn chút khả năng.
 */
function wholePercent(fraction: number, language: string): string {
  const value = Math.min(1, Math.max(0, fraction)) * 100;
  const rounded = Math.round(value);
  const safe = rounded === 100 && value < 100 ? 99 : rounded === 0 && value > 0 ? 1 : rounded;
  return `${safe.toLocaleString(language)}%`;
}

export function sceneCallout(visual: SceneVisual, language: string): Callout | null {
  switch (visual.kind) {
    case 'data': {
      const total = visual.classes.reduce((s, c) => s + c.train + c.test, 0);
      return total > 0 ? { key: 'images', value: total.toLocaleString(language) } : null;
    }
    case 'training': {
      const last = visual.metrics.at(-1);
      if (!last) return null;
      if (last.testAccuracy !== null && Number.isFinite(last.testAccuracy)) return { key: 'testScore', value: wholePercent(last.testAccuracy, language) };
      return Number.isFinite(last.trainAccuracy) ? { key: 'trainScore', value: wholePercent(last.trainAccuracy, language) } : null;
    }
    case 'evaluation': {
      const total = visual.matrix.flat().reduce((s, n) => s + n, 0);
      const correct = visual.matrix.reduce((s, row, i) => s + (row[i] ?? 0), 0);
      return total > 0 ? { key: 'correct', value: `${correct.toLocaleString(language)}/${total.toLocaleString(language)}` } : null;
    }
    case 'experiments': {
      const scores = visual.runs.map((r) => r.testAccuracy).filter((a): a is number => a !== null && Number.isFinite(a));
      return scores.length > 1 ? { key: 'best', value: wholePercent(Math.max(...scores), language) } : null;
    }
    case 'trials': {
      const last = visual.runs.at(-1);
      if (!last || visual.metric !== 'accuracy') return null;
      if (last.test !== null && Number.isFinite(last.test)) return { key: 'testScore', value: wholePercent(last.test, language) };
      return last.train !== null && Number.isFinite(last.train) ? { key: 'trainScore', value: wholePercent(last.train, language) } : null;
    }
    case 'regression':
      return visual.r2 !== null && Number.isFinite(visual.r2) ? { key: 'r2', value: visual.r2.toLocaleString(language, { maximumFractionDigits: 2 }) } : null;
    case 'prediction': {
      const { result } = visual;
      return result.task === 'classification' && result.probabilities.length > 0 ? { key: 'sure', value: wholePercent(Math.max(...result.probabilities), language) } : null;
    }
    case 'new-image':
      return visual.probabilities.length > 0 ? { key: 'sure', value: wholePercent(Math.max(...visual.probabilities), language) } : null;
    case 'odd-image':
      return visual.probabilities.length > 0 ? { key: 'stillGuess', value: wholePercent(Math.max(...visual.probabilities), language) } : null;
    default:
      return null;
  }
}

/** Nhãn con số "bật" lên sau khi cảnh vào: tỉ lệ phóng 0 → 1,15 → 1 trong khoảng tiến độ [0,15; 0,3]. */
export function calloutPop(progress: number): number {
  const t = (progress - 0.15) / 0.15;
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t < 0.6 ? (t / 0.6) * 1.15 : 1.15 - 0.15 * ((t - 0.6) / 0.4);
}
