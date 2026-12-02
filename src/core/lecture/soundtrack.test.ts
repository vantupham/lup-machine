import { chime, composeSoundtrack, DUCK_DB, duckingGain, generateMusic, MUSIC_LEVEL_DB, progressionFor, seedOf, softLimit, whoosh } from './soundtrack';

const RATE = 8000;
const rmsDb = (x: Float32Array, from = 0, to = x.length) => {
  let s = 0;
  for (let i = from; i < to; i++) s += (x[i] ?? 0) ** 2;
  return 10 * Math.log10(s / Math.max(1, to - from));
};
const peak = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

describe('nhạc nền tự tạo', () => {
  test('đúng độ dài, tất định (cùng dự án cùng bản nhạc), khác vòng hợp âm thì khác nhạc', () => {
    const a = generateMusic(6, RATE, 0);
    expect(a.length).toBe(6 * RATE);
    expect(generateMusic(6, RATE, 0)).toEqual(a);
    expect(generateMusic(6, RATE, 1)).not.toEqual(a);
  });

  test('nhạc nền nhỏ (khoảng MUSIC_LEVEL_DB), không vỡ tiếng, lên dần đầu bài và tắt dần cuối bài', () => {
    const music = generateMusic(12, RATE, 2);
    expect(rmsDb(music, 2 * RATE, 9 * RATE)).toBeGreaterThan(MUSIC_LEVEL_DB - 3);
    expect(rmsDb(music, 2 * RATE, 9 * RATE)).toBeLessThan(MUSIC_LEVEL_DB + 3);
    expect(peak(music)).toBeLessThan(0.5);
    expect(Math.abs(music[0]!)).toBe(0);
    expect(Math.abs(music.at(-1)!)).toBeLessThan(1e-3);
  });

  test('lặp một vòng 4 ô nhịp: bài dài là vòng ngắn lặp lại (sau đoạn lên dần), tạo nhanh', () => {
    const loopSamples = Math.round(10 * RATE);
    const long = generateMusic(40, RATE, 0);
    expect(long[2 * loopSamples + 123]).toBeCloseTo(long[loopSamples + 123]!, 6);
    const start = performance.now();
    generateMusic(240, 48_000, 1);
    expect(performance.now() - start).toBeLessThan(1500);
  });

  test('chọn vòng hợp âm theo tên dự án (ổn định, trong 0–2)', () => {
    expect(seedOf('Bác sĩ lá đậu')).toBe(seedOf('Bác sĩ lá đậu'));
    for (const name of ['A', 'Bác sĩ lá đậu', 'Chim cánh cụt']) expect([0, 1, 2]).toContain(progressionFor(seedOf(name)));
    expect(progressionFor(-4)).toBe(1);
  });
});

describe('hiệu ứng âm thanh', () => {
  test('tiếng "vút" 0,45 giây, im ở hai đầu, tất định theo hạt giống', () => {
    const w = whoosh(RATE, 3);
    expect(w.length).toBe(Math.round(0.45 * RATE));
    expect(Math.abs(w[0]!)).toBe(0);
    expect(whoosh(RATE, 3)).toEqual(w);
    expect(peak(w)).toBeLessThan(0.3);
  });

  test('tiếng "ting" nhẹ, tắt dần', () => {
    const c = chime(RATE);
    expect(peak(c)).toBeLessThan(0.12);
    expect(peak(c.slice(-100))).toBeLessThan(0.01);
  });
});

describe('giới hạn mềm', () => {
  test('dưới 0,9 giữ nguyên, trên đó nén êm và không vượt 1', () => {
    expect(softLimit(0.5)).toBe(0.5);
    expect(softLimit(-0.9)).toBe(-0.9);
    expect(softLimit(1.5)).toBeLessThanOrEqual(1);
    expect(softLimit(1.5)).toBeGreaterThan(softLimit(1.0));
    expect(softLimit(-3)).toBeGreaterThanOrEqual(-1);
  });
});

describe('nhạc tự nhỏ khi có lời', () => {
  test('im lặng: giữ nguyên; có lời: nhỏ đi DUCK_DB; hết lời: lên lại chậm', () => {
    const voice = new Float32Array(RATE * 3);
    for (let i = RATE; i < 2 * RATE; i++) voice[i] = 0.3 * Math.sin(i / 3);
    const gain = duckingGain(voice, RATE);
    expect(gain[RATE / 2]).toBeCloseTo(1);
    expect(20 * Math.log10(gain[Math.round(1.5 * RATE)]!)).toBeCloseTo(DUCK_DB, 0);
    // Vừa hết lời 0,1 giây: nhạc vẫn còn nhỏ (nhả chậm, không nhấp nhô giữa các từ).
    expect(gain[Math.round(2.1 * RATE)]!).toBeLessThan(0.8);
    expect(gain[3 * RATE - 1]!).toBeGreaterThan(0.9);
  });
});

describe('dải âm thanh hoàn chỉnh', () => {
  test('không có lời vẫn có nhạc nền; có lời thì lời nổi rõ trên nhạc; kẹp trong [-1, 1]', () => {
    const base = { sampleRate: RATE, duration: 6, sceneStarts: [0, 3], chimeTimes: [4], seed: 0 };
    const musicOnly = composeSoundtrack({ ...base, narration: null });
    expect(musicOnly.length).toBe(6 * RATE);
    expect(rmsDb(musicOnly, 1.5 * RATE, 2.5 * RATE)).toBeGreaterThan(-40);
    const narration = new Float32Array(6 * RATE);
    for (let i = 2 * RATE; i < 3 * RATE; i++) narration[i] = 0.9 * Math.sin(i / 4);
    const mixed = composeSoundtrack({ ...base, narration });
    expect(peak(mixed)).toBeLessThanOrEqual(1);
    // Phần nhạc dưới lời nhỏ hơn hẳn lời.
    const under = mixed.map((x, i) => x - (narration[i] ?? 0));
    expect(rmsDb(under, 2.2 * RATE, 2.8 * RATE)).toBeLessThan(rmsDb(narration, 2.2 * RATE, 2.8 * RATE) - 20);
  });

  test('"vút" ở đầu các cảnh sau cảnh đầu, "ting" đúng lúc con số bật lên', () => {
    const silentMusic = (at: number) => {
      const withSfx = composeSoundtrack({ sampleRate: RATE, duration: 6, narration: null, sceneStarts: [0, 3], chimeTimes: [4.5], seed: 0 });
      const noSfx = composeSoundtrack({ sampleRate: RATE, duration: 6, narration: null, sceneStarts: [0], chimeTimes: [], seed: 0 });
      return rmsDb(withSfx.map((x, i) => x - (noSfx[i] ?? 0)), Math.round(at * RATE), Math.round((at + 0.2) * RATE));
    };
    expect(silentMusic(2.9)).toBeGreaterThan(-60);
    expect(silentMusic(4.5)).toBeGreaterThan(-60);
    expect(silentMusic(1)).toBe(Number.NEGATIVE_INFINITY);
  });
});
