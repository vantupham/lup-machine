/**
 * Âm lượng lời đọc đều nhau giữa các video (giọng thu to nhỏ khác nhau, giọng máy khác giọng thu) và gần chuẩn
 * của các nền tảng mạng xã hội (khoảng −14 LUFS). Đo độ to kiểu "tích phân có cổng" như chuẩn EBU R128
 * (khối 400 ms, cổng tuyệt đối −60 dB cho tiếng nói, cổng tương đối −10 dB) nhưng không có bộ lọc K, nên là phép xấp xỉ:
 * với tiếng nói, mục tiêu −16 dBFS ở đây cho kết quả nghe gần −14 LUFS.
 */

export const TARGET_LOUDNESS_DB = -16;
/** Đỉnh tối đa sau khi chỉnh (chừa khoảng cho bộ mã hóa AAC/Opus, tránh vỡ tiếng). */
export const PEAK_CEILING_DB = -2;
/** Không khuếch đại quá ngần này lần (+12 dB): bản thu chỉ có tiếng xì không bị đẩy thành tiếng ồn lớn. */
export const MAX_GAIN = 4;

const BLOCK_SECONDS = 0.4;
const HOP_SECONDS = 0.1;
/** Tiếng nói thật hiếm khi nhỏ hơn mức này; thấp hơn coi là im lặng hoặc tiếng ồn nền. */
const ABSOLUTE_GATE_DB = -60;
const RELATIVE_GATE_DB = -10;

const toDb = (power: number): number => 10 * Math.log10(power);

/** Độ to tích phân có cổng (dB so với biên độ tối đa); null khi im lặng. */
export function gatedLoudness(samples: Float32Array, sampleRate: number): number | null {
  // Đoạn ngắn hơn một khối (một câu rất ngắn) thì đo cả đoạn như một khối.
  const block = Math.max(1, Math.min(samples.length, Math.round(BLOCK_SECONDS * sampleRate)));
  const hop = Math.max(1, Math.round(HOP_SECONDS * sampleRate));
  const powers: number[] = [];
  for (let start = 0; samples.length > 0 && start + block <= samples.length; start += hop) {
    let sum = 0;
    for (let i = start; i < start + block; i++) sum += (samples[i] ?? 0) ** 2;
    powers.push(sum / block);
  }
  const loud = powers.filter((p) => p > 0 && toDb(p) > ABSOLUTE_GATE_DB);
  if (loud.length === 0) return null;
  const mean = loud.reduce((s, p) => s + p, 0) / loud.length;
  const kept = loud.filter((p) => toDb(p) > toDb(mean) + RELATIVE_GATE_DB);
  return toDb(kept.reduce((s, p) => s + p, 0) / kept.length);
}

/** Hệ số nhân để đưa lời đọc về độ to mục tiêu, không để đỉnh vượt trần, không khuếch đại quá MAX_GAIN. */
export function loudnessGain(samples: Float32Array, sampleRate: number): number {
  const loudness = gatedLoudness(samples, sampleRate);
  if (loudness === null) return 1;
  const peak = samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  const wanted = 10 ** ((TARGET_LOUDNESS_DB - loudness) / 20);
  const ceiling = peak > 0 ? 10 ** (PEAK_CEILING_DB / 20) / peak : MAX_GAIN;
  return Math.min(wanted, ceiling, MAX_GAIN);
}

/** Bản đã chỉnh âm lượng (mảng mới, không sửa mảng gốc). */
export function normalizeLoudness(samples: Float32Array, sampleRate: number): Float32Array {
  const gain = loudnessGain(samples, sampleRate);
  return gain === 1 ? samples.slice() : samples.map((x) => x * gain);
}
