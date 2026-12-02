import { gatedLoudness, loudnessGain, MAX_GAIN, normalizeLoudness, PEAK_CEILING_DB, TARGET_LOUDNESS_DB } from './loudness';

const RATE = 16000;
const tone = (amp: number, seconds: number) => Float32Array.from({ length: Math.round(RATE * seconds) }, (_, i) => amp * Math.sin((2 * Math.PI * 220 * i) / RATE));
const concat = (...parts: Float32Array[]) => {
  const out = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};
const peakDb = (x: Float32Array) => 20 * Math.log10(x.reduce((m, v) => Math.max(m, Math.abs(v)), 0));

describe('âm lượng lời đọc', () => {
  test('đo độ to: sóng sin biên độ A có độ to 20·log10(A/√2)', () => {
    expect(gatedLoudness(tone(0.5, 2), RATE)).toBeCloseTo(20 * Math.log10(0.5 / Math.SQRT2), 1);
  });

  test('khoảng lặng không kéo độ to xuống (cổng): nói rồi nghỉ dài vẫn đo như chỉ có tiếng nói', () => {
    const speech = tone(0.5, 2);
    expect(gatedLoudness(concat(speech, new Float32Array(RATE * 6)), RATE)).toBeCloseTo(gatedLoudness(speech, RATE)!, 0);
    expect(gatedLoudness(new Float32Array(RATE), RATE)).toBeNull();
  });

  test('giọng nhỏ được nâng lên mục tiêu, giọng to được hạ xuống', () => {
    // Giọng thu nhỏ (cần nâng ~3 lần) và giọng thu quá to.
    for (const amp of [0.08, 0.6]) {
      const out = normalizeLoudness(tone(amp, 2), RATE);
      expect(gatedLoudness(out, RATE)!).toBeCloseTo(TARGET_LOUDNESS_DB, 0);
    }
  });

  test('không để đỉnh vượt trần: một tiếng bộp lớn giữa giọng nhỏ thì nâng ít lại', () => {
    const spiky = tone(0.05, 2);
    spiky[100] = 0.9;
    const out = normalizeLoudness(spiky, RATE);
    expect(peakDb(out)).toBeLessThanOrEqual(PEAK_CEILING_DB + 1e-6);
  });

  test('đoạn ngắn hơn một khối đo (0,4 giây) vẫn được chỉnh', () => {
    const out = normalizeLoudness(tone(0.08, 0.2), RATE);
    expect(gatedLoudness(out, RATE)!).toBeCloseTo(TARGET_LOUDNESS_DB, 0);
  });

  test('bản thu chỉ có tiếng xì nhỏ: không đẩy thành tiếng ồn lớn', () => {
    const hiss = Float32Array.from({ length: RATE * 2 }, (_, i) => 0.001 * Math.sin(i * 12.9898) * Math.cos(i * 78.233));
    expect(loudnessGain(hiss, RATE)).toBe(1);
    const quietHiss = Float32Array.from({ length: RATE * 2 }, (_, i) => 0.02 * Math.sin(i * 12.9898));
    expect(loudnessGain(quietHiss, RATE)).toBeLessThanOrEqual(MAX_GAIN);
  });

  test('im lặng giữ nguyên; tiếng rất nhỏ không bị khuếch đại quá MAX_GAIN lần; không sửa mảng gốc', () => {
    expect(loudnessGain(new Float32Array(RATE), RATE)).toBe(1);
    expect(loudnessGain(new Float32Array(0), RATE)).toBe(1);
    expect(loudnessGain(tone(0.001, 2), RATE)).toBeLessThanOrEqual(MAX_GAIN);
    const input = tone(0.05, 1);
    const copy = input.slice();
    normalizeLoudness(input, RATE);
    expect(input).toEqual(copy);
  });
});
