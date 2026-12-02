import { CHILD_QUESTION_PACE, CHILD_SPEED, speedUp, styleLength, styleSpeed } from './voice-style';

const RATE = 22050;
const sine = (hz: number, seconds: number) => Float32Array.from({ length: Math.round(RATE * seconds) }, (_, i) => 0.5 * Math.sin((2 * Math.PI * hz * i) / RATE));
const rms = (x: Float32Array, from = 0, to = x.length) => Math.sqrt(x.slice(from, to).reduce((s, v) => s + v * v, 0) / (to - from));

/** Tần số ước lượng bằng số lần cắt qua 0 (bỏ hai đầu). */
function frequency(x: Float32Array): number {
  const from = 200;
  const to = x.length - 200;
  let crossings = 0;
  for (let i = from + 1; i < to; i++) if ((x[i - 1]! < 0) !== (x[i]! < 0)) crossings++;
  return (crossings / 2) * (RATE / (to - from));
}

describe('kiểu giọng', () => {
  test('người lớn giữ nguyên, kiểu trẻ em đọc chậm 1,25 lần rồi phát nhanh lại', () => {
    expect(styleSpeed('adult')).toBe(1);
    expect(styleSpeed('child')).toBe(CHILD_SPEED);
    expect(CHILD_SPEED).toBe(1.25);
  });
});

test('câu hỏi của bạn nhỏ (hỏi–đáp): cùng cao độ kiểu trẻ em nhưng đọc chậm hơn ~12%', () => {
  expect(styleSpeed('child-question')).toBe(CHILD_SPEED);
  expect(styleLength('child-question') / styleSpeed('child-question')).toBeCloseTo(CHILD_QUESTION_PACE);
  expect(styleLength('child') / styleSpeed('child')).toBe(1);
  expect(styleLength('adult')).toBe(1);
});

describe('speedUp', () => {
  test('phát nhanh 1,25 lần: tần số 200 Hz thành 250 Hz, độ dài còn 1/1,25', () => {
    const input = sine(200, 1);
    const out = speedUp(input, 1.25);
    expect(out.length).toBe(Math.floor(input.length / 1.25));
    expect(frequency(out)).toBeCloseTo(250, -1);
  });

  test('giữ âm lượng của tiếng nói (âm trầm đi qua gần như nguyên vẹn)', () => {
    const out = speedUp(sine(300, 0.5), 1.25);
    expect(rms(out, 100, out.length - 100) / rms(sine(300, 0.5))).toBeCloseTo(1, 1);
  });

  test('lọc âm quá cao trước khi phát nhanh: không gập thành tiếng rè (răng cưa)', () => {
    // 10 kHz × 1,25 = 12,5 kHz > Nyquist (11 025 Hz): nếu không lọc sẽ gập xuống ~9,5 kHz.
    const out = speedUp(sine(10_000, 0.5), 1.25);
    expect(rms(out, 100, out.length - 100)).toBeLessThan(0.02);
  });

  test('hệ số 1: bản sao, không dùng chung bộ nhớ; hệ số < 1 hoặc không phải số: báo lỗi', () => {
    const input = sine(200, 0.01);
    const copy = speedUp(input, 1);
    expect(copy).toEqual(input);
    expect(copy).not.toBe(input);
    expect(() => speedUp(input, 0.8)).toThrow(RangeError);
    expect(() => speedUp(input, Number.NaN)).toThrow(RangeError);
  });

  test('tín hiệu không đổi giữ nguyên cả ở hai đầu (cửa sổ bị cắt vẫn đúng âm lượng)', () => {
    const out = speedUp(new Float32Array(2000).fill(0.3), 1.25);
    for (const i of [0, 1, 10, out.length - 10, out.length - 1]) expect(out[i]).toBeCloseTo(0.3, 3);
  });

  test('đỉnh âm lớn không vượt [-1, 1] (lọc sinc có thể vọt quá ở cạnh dốc)', () => {
    const square = Float32Array.from({ length: 4000 }, (_, i) => (Math.floor(i / 50) % 2 === 0 ? 1 : -1));
    const out = speedUp(square, 1.25);
    expect(Math.max(...out.map(Math.abs))).toBeLessThanOrEqual(1);
  });

  test('âm thanh rỗng vẫn chạy', () => {
    expect(speedUp(new Float32Array(0), 1.25).length).toBe(0);
  });
});
