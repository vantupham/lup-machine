/**
 * Kiểu giọng máy. "Kiểu trẻ em" không phải giọng một em bé thật: mô hình đọc chậm hơn k lần
 * (length_scale × k) rồi phát nhanh k lần → độ dài như cũ, cao độ và formant cùng tăng k lần,
 * nghe như giọng nhỏ tuổi. Thanh điệu tiếng Việt vẫn rõ vì cả đường cao độ cùng nâng đều.
 */
/** 'child-question': câu hỏi của bạn nhỏ trong hỏi–đáp: giọng kiểu trẻ em, đọc chậm hơn một chút cho rõ. */
export type VoiceStyle = 'adult' | 'child' | 'child-question';

/** k = 1,25: cao hơn ~3,9 nửa cung (đã nghe thử 1,15 / 1,25 / 1,35 và chọn 1,25). */
export const CHILD_SPEED = 1.25;

/** Câu hỏi của bạn nhỏ chậm hơn ~12% so với giọng kiểu trẻ em thường (cùng cao độ). */
export const CHILD_QUESTION_PACE = 1.12;

/** Hệ số phát nhanh (nâng cao độ và formant): kiểu trẻ em, câu hỏi của bạn nhỏ. */
export function styleSpeed(style: VoiceStyle): number {
  return style === 'adult' ? 1 : CHILD_SPEED;
}

/** Hệ số đọc chậm của mô hình (length_scale) trước khi phát nhanh: lớn hơn styleSpeed thì nghe chậm hơn bình thường. */
export function styleLength(style: VoiceStyle): number {
  if (style === 'adult') return 1;
  return style === 'child-question' ? CHILD_SPEED * CHILD_QUESTION_PACE : CHILD_SPEED;
}

/** Nửa bề rộng nhân lọc theo mẫu đầu ra: 16 cho dải chuyển tiếp hẹp, đủ cho tiếng nói. */
const HALF_TAPS = 16;

const sinc = (x: number): number => (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));

interface Kernel {
  /** Chỉ số mẫu gốc đầu tiên, tính từ phần nguyên của vị trí. */
  readonly offset: number;
  readonly weights: Float32Array;
}

/** Nhân lọc sinc (cắt ở 1/factor Nyquist) có cửa sổ Blackman cho một độ lệch lẻ `frac` (0 ≤ frac < 1). */
function makeKernel(frac: number, factor: number): Kernel {
  const cutoff = 1 / factor;
  const reach = HALF_TAPS * factor;
  const offset = Math.ceil(frac - reach);
  const weights = new Float32Array(Math.floor(frac + reach) - offset + 1);
  for (let k = 0; k < weights.length; k++) {
    const d = (offset + k - frac) / reach; // −1 … 1 trong cửa sổ
    const window = 0.42 + 0.5 * Math.cos(Math.PI * d) + 0.08 * Math.cos(2 * Math.PI * d);
    weights[k] = cutoff * sinc(cutoff * (offset + k - frac)) * window;
  }
  return { offset, weights };
}

/**
 * Phát nhanh `factor` lần (factor ≥ 1): mẫu thứ j của kết quả lấy tại vị trí j × factor của bản gốc,
 * nội suy bằng sinc có cửa sổ Blackman và lọc thông thấp ở 1/factor Nyquist (âm cao không gập thành tiếng rè).
 * Nhân lọc tính sẵn theo phần lẻ của vị trí (k = 1,25 chỉ có 4 phần lẻ): vòng lặp chính chỉ còn nhân cộng.
 */
export function speedUp(samples: Float32Array, factor: number): Float32Array {
  if (!(factor >= 1)) throw new RangeError(`Hệ số phát nhanh phải ≥ 1, nhận ${factor}`);
  if (factor === 1) return samples.slice();
  const kernels = new Map<number, Kernel>();
  const out = new Float32Array(Math.floor(samples.length / factor));
  for (let j = 0; j < out.length; j++) {
    const center = j * factor;
    const base = Math.floor(center);
    const frac = Math.round((center - base) * 1e6) / 1e6;
    let kernel = kernels.get(frac);
    if (!kernel) {
      kernel = makeKernel(frac, factor);
      kernels.set(frac, kernel);
    }
    let sum = 0;
    let weight = 0;
    const start = base + kernel.offset;
    for (let k = Math.max(0, -start); k < kernel.weights.length && start + k < samples.length; k++) {
      const w = kernel.weights[k]!;
      sum += samples[start + k]! * w;
      weight += w;
    }
    // Chuẩn hóa theo tổng trọng số (giữ âm lượng cả ở hai đầu, nơi cửa sổ bị cắt);
    // kẹp vào [-1, 1] vì lọc sinc có thể vọt quá ở đỉnh âm lớn.
    out[j] = weight === 0 ? 0 : Math.max(-1, Math.min(1, sum / weight));
  }
  return out;
}
