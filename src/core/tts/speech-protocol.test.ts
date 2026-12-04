import { portPair } from '../../../tests/setup/fake-port';
import { connectSynthesizer, serveSynthesizer, type DownloadProgress, type Synthesizer } from './speech-protocol';

const fakeSynth = (overrides: Partial<Synthesizer> = {}): Synthesizer => ({
  sampleRate: 22050,
  speak: async (text) => Float32Array.from({ length: text.length }, (_, i) => i / 10),
  ...overrides,
});

function setup(create: (onProgress: (p: DownloadProgress) => void) => Promise<Synthesizer>) {
  const [ui, worker] = portPair();
  serveSynthesizer(worker, create);
  const terminate = vi.fn();
  const progress: DownloadProgress[] = [];
  return { ui, worker, terminate, progress, connect: () => connectSynthesizer(ui, terminate, (p) => progress.push(p)) };
}

describe('giao thức giọng máy qua Web Worker', () => {
  test('khởi động: báo tiến độ tải, trả tần số lấy mẫu; đọc câu trả âm thanh', async () => {
    const { connect, progress } = setup(async (onProgress) => {
      onProgress({ loaded: 5, total: 10 });
      onProgress({ loaded: 10, total: 10 });
      return fakeSynth();
    });
    const synth = await connect();
    expect(synth.sampleRate).toBe(22050);
    expect(progress).toEqual([{ loaded: 5, total: 10 }, { loaded: 10, total: 10 }]);
    expect(Array.from(await synth.speak('abc'))).toEqual([0, 0.1, 0.2].map((v) => Math.fround(v)));
  });

  test('kiểu giọng đi qua worker; kiểu lạ đọc giọng người lớn', async () => {
    const styles: unknown[] = [];
    const { connect, ui } = setup(async () => fakeSynth({ speak: async (_text, style) => (styles.push(style), new Float32Array(1)) }));
    const synth = await connect();
    await synth.speak('a', 'child');
    await synth.speak('a');
    // Tin nhắn giả mạo gửi thẳng vào worker với kiểu giọng không hợp lệ.
    ui.postMessage({ id: 99, kind: 'speak', text: 'a', style: 'robot' });
    await vi.waitFor(() => expect(styles).toEqual(['child', 'adult', 'adult']));
  });

  test('người đọc đi qua worker; mặc định Ngọc Lan, mã lạ cũng đọc bằng Ngọc Lan', async () => {
    const voices: unknown[] = [];
    const { connect, ui } = setup(async () => fakeSynth({ speak: async (_text, _style, voice) => (voices.push(voice), new Float32Array(1)) }));
    const synth = await connect();
    await synth.speak('a', 'adult', 'quang-huy');
    await synth.speak('a');
    ui.postMessage({ id: 98, kind: 'speak', text: 'a', style: 'adult', voice: 'constructor' });
    await vi.waitFor(() => expect(voices).toEqual(['quang-huy', 'ngoc-lan', 'ngoc-lan']));
  });

  test('âm thanh được chuyển giao (không sao chép) từ worker', async () => {
    const samples = new Float32Array(4);
    const { connect } = setup(async () => fakeSynth({ speak: async () => samples }));
    const synth = await connect();
    await synth.speak('a');
    expect(samples.byteLength).toBe(0); // bộ đệm đã chuyển sang phía giao diện
  });

  test('chỉ tải giọng một lần dù gọi nhiều lần', async () => {
    const create = vi.fn(async () => fakeSynth());
    const { connect } = setup(create);
    const synth = await connect();
    await Promise.all([synth.speak('a'), synth.speak('b')]);
    expect(create).toHaveBeenCalledTimes(1);
  });

  test('lỗi tải giọng: báo lỗi, lần sau được thử lại', async () => {
    let attempts = 0;
    const { connect } = setup(async () => {
      attempts++;
      if (attempts === 1) throw new Error('mất mạng');
      return fakeSynth();
    });
    await expect(connect()).rejects.toThrow('mất mạng');
    // Kết nối lại tới cùng worker: lần này tải được.
    await expect(connect()).resolves.toMatchObject({ sampleRate: 22050 });
    expect(attempts).toBe(2);
  });

  test('lỗi khi đọc chuyển thành Error ở phía giao diện', async () => {
    const { connect } = setup(async () => fakeSynth({ speak: () => Promise.reject(new Error('mô hình lỗi')) }));
    const synth = await connect();
    await expect(synth.speak('a')).rejects.toThrow('mô hình lỗi');
  });

  test('worker sập hoặc bị tắt: mọi lời gọi đang chờ và về sau đều báo lỗi', async () => {
    const { connect, ui, terminate } = setup(async () => fakeSynth({ speak: () => new Promise(() => {}) }));
    const synth = await connect();
    const waiting = synth.speak('a');
    ui.emit('error', { data: undefined });
    await expect(waiting).rejects.toThrow('dừng đột ngột');
    await expect(synth.speak('b')).rejects.toThrow('dừng đột ngột');
    synth.dispose();
    expect(terminate).toHaveBeenCalled();
  });

  test('bỏ qua tin nhắn lạ ở cả hai phía', async () => {
    const { connect, ui, worker } = setup(async () => fakeSynth());
    worker.emit('message', { data: { kind: 'hack' } });
    ui.emit('message', { data: { id: 999, kind: 'result', value: 1 } });
    const synth = await connect();
    expect(synth.sampleRate).toBe(22050);
  });
});
