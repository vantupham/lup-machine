/**
 * Nhạc nền và hiệu ứng âm thanh cho video bài giảng, do ứng dụng tự tạo bằng phép tính (bản quyền của dự án,
 * không dùng bản nhạc của ai), tất định: cùng dự án luôn ra cùng một bản. Nhạc nhẹ, vui (96 nhịp/phút),
 * tự nhỏ đi khi có lời đọc ("ducking"); tiếng "vút" khi chuyển cảnh, tiếng "ting" khi con số chính bật lên.
 */

const TEMPO_BPM = 96;
const BEAT = 60 / TEMPO_BPM;
const BAR = BEAT * 4;
/** Ba vòng hợp âm (tên nốt gốc theo số nửa cung so với A4): mỗi dự án một vòng, video không nghe giống hệt nhau. */
const PROGRESSIONS: readonly (readonly (readonly number[])[])[] = [
  [[-9, -5, -2], [-2, 2, 5], [0, 3, 7], [-4, 0, 3]], // Đô – Son – La thứ – Fa
  [[0, 3, 7], [-4, 0, 3], [-9, -5, -2], [-2, 2, 5]], // La thứ – Fa – Đô – Son
  [[-4, 0, 3], [-2, 2, 5], [-5, -2, 2], [0, 3, 7]], // Fa – Son – Mi thứ – La thứ
];

/** Độ to nhạc nền (RMS, dB so với tối đa) khi không có lời; có lời thì nhỏ thêm DUCK_DB. */
export const MUSIC_LEVEL_DB = -27;
export const DUCK_DB = -12;
const FADE_IN = 1;
const FADE_OUT = 2;

const freq = (semitonesFromA4: number): number => 440 * 2 ** (semitonesFromA4 / 12);
const dbToGain = (db: number): number => 10 ** (db / 20);

/** Chọn vòng hợp âm theo một số bất kỳ (vd. băm tên dự án). */
export function progressionFor(seed: number): number {
  return ((Math.floor(Math.abs(seed)) % PROGRESSIONS.length) + PROGRESSIONS.length) % PROGRESSIONS.length;
}

/** Băm chuỗi thành số (FNV-1a) để chọn vòng hợp âm theo tên dự án. */
export function seedOf(text: string): number {
  let h = 0x811c9dc5;
  for (const ch of text) h = Math.imul(h ^ (ch.codePointAt(0) ?? 0), 0x01000193) >>> 0;
  return h;
}

/** Một nốt có đường bao "gảy": vào nhanh, tắt dần theo hàm mũ. */
function pluck(t: number, f: number, decay: number): number {
  if (t < 0) return 0;
  const env = Math.min(1, t / 0.005) * Math.exp(-t / decay);
  return env * (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t));
}

/** Vòng nhạc đã tạo theo (vòng hợp âm, tần số lấy mẫu): đổi khổ, đổi mức không phải tạo lại. */
const loops = new Map<string, Float32Array>();

/**
 * Một vòng 4 ô nhịp (đủ cả vòng hợp âm, ~10 giây), đã chỉnh về MUSIC_LEVEL_DB. Mọi nốt bắt đầu và kết thúc
 * trong ô nhịp của nó nên lặp vòng này liền mạch: tạo 10 giây thay vì cả bài (nhanh ~60 lần, không đứng hình).
 */
function musicLoop(sampleRate: number, seed: number): Float32Array {
  const key = `${progressionFor(seed)}:${sampleRate}`;
  const cached = loops.get(key);
  if (cached) return cached;
  const chords = PROGRESSIONS[progressionFor(seed)]!;
  const loop = new Float32Array(Math.round(BAR * chords.length * sampleRate));
  const eighth = BEAT / 2;
  for (let i = 0; i < loop.length; i++) {
    const t = i / sampleRate;
    const bar = Math.floor(t / BAR);
    const inBar = t - bar * BAR;
    const chord = chords[bar % chords.length]!;
    // Nền (pad): ba nốt của hợp âm, mỗi ô nhịp lên xuống mềm.
    const padEnv = Math.min(1, inBar / 0.4) * Math.min(1, (BAR - inBar) / 0.4);
    let s = 0;
    for (const n of chord) s += 0.05 * padEnv * Math.sin(2 * Math.PI * freq(n - 12) * t);
    // Bè trầm: nốt gốc mỗi phách.
    s += 0.07 * pluck(inBar % BEAT, freq(chord[0]! - 24), 0.35);
    // Rải hợp âm (móc đơn) ở quãng cao, nhẹ.
    const step = Math.floor(inBar / eighth);
    s += 0.035 * pluck(inBar - step * eighth, freq(chord[step % chord.length]!), 0.22);
    loop[i] = s;
  }
  const rms = Math.sqrt(loop.reduce((acc, x) => acc + x * x, 0) / Math.max(1, loop.length));
  const gain = rms > 0 ? dbToGain(MUSIC_LEVEL_DB) / rms : 0;
  const leveled = loop.map((x) => x * gain);
  loops.set(key, leveled);
  return leveled;
}

/** Nhạc nền dài `seconds` giây (mono), đã chỉnh về MUSIC_LEVEL_DB, có lên dần đầu bài và tắt dần cuối bài. */
export function generateMusic(seconds: number, sampleRate: number, seed = 0): Float32Array {
  const loop = musicLoop(sampleRate, seed);
  const out = new Float32Array(Math.max(0, Math.ceil(seconds * sampleRate)));
  const total = out.length / sampleRate;
  for (let i = 0; i < out.length; i++) {
    const t = i / sampleRate;
    out[i] = (loop[i % loop.length] ?? 0) * Math.min(1, t / FADE_IN) * Math.min(1, Math.max(0, (total - t) / FADE_OUT));
  }
  return out;
}

/** Số ngẫu nhiên tất định (LCG) cho tiếng "vút" (cùng video luôn cùng âm thanh). */
function noise(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0xffffffff - 0.5;
  };
}

/** Tiếng "vút" khi chuyển cảnh: tiếng xì lọc thấp, to dần rồi nhỏ dần trong 0,45 giây. */
export function whoosh(sampleRate: number, seed = 1): Float32Array {
  const length = Math.round(0.45 * sampleRate);
  const rand = noise(seed);
  let low = 0;
  return Float32Array.from({ length }, (_, i) => {
    const t = i / length;
    // Bộ lọc thông thấp một cực, tần số cắt quét lên rồi xuống: nghe như gió lướt qua.
    const alpha = 0.02 + 0.25 * Math.sin(Math.PI * t);
    low += alpha * (rand() - low);
    return 0.5 * Math.sin(Math.PI * t) ** 2 * low;
  });
}

/** Tiếng "ting" nhẹ (hai nốt cao tắt dần) khi con số chính bật lên. */
export function chime(sampleRate: number): Float32Array {
  const length = Math.round(0.7 * sampleRate);
  return Float32Array.from({ length }, (_, i) => {
    const t = i / sampleRate;
    return 0.06 * Math.exp(-t / 0.18) * (Math.sin(2 * Math.PI * 1318.5 * t) + 0.6 * Math.sin(2 * Math.PI * 1975.5 * t));
  });
}

/**
 * Hệ số nhạc nền theo thời gian: 1 khi im lặng, DUCK_DB khi có lời; bám lời nhanh (20 ms), nhả chậm (300 ms)
 * để nhạc không "nhấp nhô" giữa các từ.
 */
export function duckingGain(voice: Float32Array, sampleRate: number): Float32Array {
  const attack = 1 - Math.exp(-1 / (0.02 * sampleRate));
  const release = 1 - Math.exp(-1 / (0.3 * sampleRate));
  const ducked = dbToGain(DUCK_DB);
  const threshold = dbToGain(-40);
  let level = 0;
  return voice.map((x) => {
    const target = Math.abs(x) > threshold ? 1 : 0;
    level += (target > level ? attack : release) * (target - level);
    return 1 - (1 - ducked) * level;
  });
}

export interface SoundtrackInput {
  readonly sampleRate: number;
  readonly duration: number;
  /** Lời đọc đã trộn và chuẩn âm lượng (null: video không lời). */
  readonly narration: Float32Array | null;
  /** Đầu mỗi cảnh (giây): tiếng "vút". */
  readonly sceneStarts: readonly number[];
  /** Lúc con số chính bật lên (giây): tiếng "ting". */
  readonly chimeTimes: readonly number[];
  readonly seed: number;
}

/** Giới hạn mềm: dưới 0,9 giữ nguyên, trên đó nén êm về sát 1 (tiếng "vút", "ting" chồng lên lời không vỡ tiếng). */
export function softLimit(x: number): number {
  const a = Math.abs(x);
  if (a <= 0.9) return x;
  return Math.sign(x) * (0.9 + 0.1 * Math.tanh((a - 0.9) / 0.1));
}

/** Dải âm thanh hoàn chỉnh: lời đọc + nhạc nền (tự nhỏ khi có lời) + hiệu ứng, qua giới hạn mềm. */
export function composeSoundtrack(input: SoundtrackInput): Float32Array {
  const { sampleRate, narration } = input;
  const length = Math.max(narration?.length ?? 0, Math.ceil(input.duration * sampleRate));
  const out = new Float32Array(length);
  const music = generateMusic(length / sampleRate, sampleRate, input.seed);
  const duck = narration ? duckingGain(narration, sampleRate) : null;
  for (let i = 0; i < length; i++) out[i] = (music[i] ?? 0) * (duck?.[i] ?? 1) + (narration?.[i] ?? 0);
  const place = (sound: Float32Array, at: number) => {
    const start = Math.round(at * sampleRate);
    for (let i = 0; i < sound.length && start + i < length; i++) if (start + i >= 0) out[start + i] = (out[start + i] ?? 0) + (sound[i] ?? 0);
  };
  // Cảnh đầu không "vút" (chưa có gì để chuyển).
  input.sceneStarts.slice(1).forEach((at, k) => place(whoosh(sampleRate, k + 1), at - 0.15));
  input.chimeTimes.forEach((at) => place(chime(sampleRate), at));
  return out.map(softLimit);
}
