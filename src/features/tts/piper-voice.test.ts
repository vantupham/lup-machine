// @vitest-environment node
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import * as ort from 'onnxruntime-web';
import type { Synthesizer } from '@/core/tts/speech-protocol';
import { createPiperSynthesizer, parseVoiceConfig, SENTENCE_GAP_SECONDS, type OrtLike } from './piper-voice';
import { VOICE_MODEL_BYTES, VOICE_MODEL_URL } from './voice-files';
import voiceConfig from '@/core/tts/vi_VN-vais1000-medium.onnx.json';

const MODEL_FILE = new URL(`../../../public/tts/${VOICE_MODEL_URL.split('/').at(-1) ?? ''}`, import.meta.url);
const CONFIG = parseVoiceConfig(voiceConfig);

test('tên tệp mô hình mang 8 ký tự đầu mã băm SHA-256 của chính nó (đổi mô hình là đổi tên)', () => {
  const hash = createHash('sha256').update(readFileSync(MODEL_FILE)).digest('hex');
  expect(VOICE_MODEL_URL).toContain(`-${hash.slice(0, 8)}.onnx`);
});

test('cỡ mô hình biết trước (dùng cho thanh tiến độ khi máy chủ nén gzip) khớp tệp thật', () => {
  expect(statSync(MODEL_FILE).size).toBe(VOICE_MODEL_BYTES);
});

describe('parseVoiceConfig', () => {
  test('đọc đúng tệp cấu hình của giọng vais1000', () => {
    expect(CONFIG).toMatchObject({ sampleRate: 22050, noiseScale: 0.5, lengthScale: 1, noiseW: 0.333 });
    expect(CONFIG.idMap['^']).toEqual([1]);
  });

  test.each([
    [null, 'không hợp lệ'],
    [{ audio: { sample_rate: 22050 } }, 'không hợp lệ'],
    [{ audio: { sample_rate: 22050 }, inference: { noise_scale: 0.5, length_scale: 1, noise_w: 0.3 }, phoneme_id_map: { a: [1] } }, 'thiếu ký hiệu'],
  ])('báo lỗi khi cấu hình sai: %j', (raw, message) => {
    expect(() => parseVoiceConfig(raw)).toThrow(message);
  });
});

// Chạy mô hình int8 thật (18,7 MB) bằng onnxruntime-web WASM trong Node: cùng mã với Web Worker trên trình duyệt.
describe('createPiperSynthesizer với mô hình thật', () => {
  let synth: Synthesizer;

  beforeAll(async () => {
    ort.env.wasm.numThreads = 1;
    const model = readFileSync(MODEL_FILE);
    synth = await createPiperSynthesizer(ort as unknown as OrtLike, model, CONFIG);
  }, 60_000);

  const seconds = (samples: Float32Array): number => samples.length / CONFIG.sampleRate;
  const rms = (samples: Float32Array): number => Math.sqrt(samples.reduce((s, x) => s + x * x, 0) / samples.length);

  test('đọc một câu tiếng Việt: thời lượng hợp lý, có tiếng, không vượt biên độ', async () => {
    const samples = await synth.speak('Mỗi lớp có ba mươi ảnh.');
    // 7 âm tiết ở ~4,6 âm tiết/giây ≈ 1,5 giây.
    expect(seconds(samples)).toBeGreaterThan(0.8);
    expect(seconds(samples)).toBeLessThan(4);
    expect(rms(samples)).toBeGreaterThan(0.01);
    expect(samples.every((x) => Number.isFinite(x) && Math.abs(x) <= 1.5)).toBe(true);
  }, 30_000);

  test('hai câu: dài hơn một câu, có khoảng lặng giữa hai câu', async () => {
    const one = await synth.speak('Lá khỏe.');
    const two = await synth.speak('Lá khỏe. Lá khỏe.');
    expect(seconds(two)).toBeGreaterThan(2 * seconds(one) * 0.7 + SENTENCE_GAP_SECONDS * 0.9);
  }, 30_000);

  test('nhiều lời gọi cùng lúc: xếp hàng, đều trả đúng âm thanh (không chạy chồng trên một phiên)', async () => {
    const [a, b, c] = await Promise.all([synth.speak('Lá khỏe.'), synth.speak('Gỉ sắt.'), synth.speak('Đốm góc.')]);
    for (const samples of [a, b, c]) expect(seconds(samples!)).toBeGreaterThan(0.3);
  }, 60_000);

  test('kiểu trẻ em: độ dài gần như cũ, giọng cao hơn (cắt qua 0 dày hơn)', async () => {
    const text = 'Hôm nay mình cùng dạy máy nhận biết ba loại lá đậu nhé.';
    const adult = await synth.speak(text, 'adult');
    const child = await synth.speak(text, 'child');
    const ratio = seconds(child) / seconds(adult);
    // Mô hình rút bớt chỗ ngừng khi đọc chậm nên kiểu trẻ em ngắn hơn chút (~0,9 lần khi nghe thử).
    expect(ratio).toBeGreaterThan(0.8);
    expect(ratio).toBeLessThan(1.05);
    const crossingsPerSecond = (x: Float32Array) => {
      let n = 0;
      for (let i = 1; i < x.length; i++) if ((x[i - 1]! < 0) !== (x[i]! < 0)) n++;
      return n / seconds(x);
    };
    expect(crossingsPerSecond(child)).toBeGreaterThan(crossingsPerSecond(adult) * 1.1);
    expect(rms(child)).toBeGreaterThan(0.01);
  }, 60_000);

  test('chữ không đọc được: âm thanh rỗng, không lỗi', async () => {
    expect((await synth.speak('😀 …')).length).toBe(0);
  }, 30_000);
});
