import { act, renderHook, waitFor } from '@testing-library/react';
import type { DownloadProgress, Synthesizer } from '@/core/tts/speech-protocol';
import type { MachineRequest } from './machine-voice';

const loader = vi.hoisted(() => ({ loadSynthesizer: vi.fn() }));
vi.mock('@/features/tts/speech-loader.browser', () => loader);

const { useMachineVoices } = await import('./useMachineVoices');

/** Mỗi lần chạy kiểm thử dùng lời khác nhau: bộ nhớ đệm âm thanh là chung cho cả mô-đun. */
let run = 0;
const requests = (...ids: string[]): MachineRequest[] => ids.map((id) => ({ sceneId: id, segments: [{ text: `${id} lần ${run}` }] }));

function fakeSynth(): Synthesizer & { speak: ReturnType<typeof vi.fn> } {
  return { sampleRate: 22050, speak: vi.fn(async (text: string) => Float32Array.from({ length: text.length }, () => 0.1)) };
}

beforeEach(() => {
  run++;
  loader.loadSynthesizer.mockReset();
});

describe('useMachineVoices', () => {
  test('chưa chọn giọng máy: không tải gì', () => {
    const { result } = renderHook(() => useMachineVoices(requests('a'), false));
    expect(result.current.status).toEqual({ phase: 'idle' });
    expect(result.current.isPreparing).toBe(false);
    expect(loader.loadSynthesizer).not.toHaveBeenCalled();
  });

  test('tải giọng (báo tiến độ), đọc từng cảnh, trả âm thanh theo cảnh', async () => {
    const synth = fakeSynth();
    let report: (p: DownloadProgress) => void = () => {};
    let finishLoad: () => void = () => {};
    loader.loadSynthesizer.mockImplementation((onProgress: (p: DownloadProgress) => void) => {
      report = onProgress;
      return new Promise<Synthesizer>((resolve) => (finishLoad = () => resolve(synth)));
    });
    const reqs = requests('a', 'b');
    const { result } = renderHook(() => useMachineVoices(reqs, true));
    expect(result.current.isPreparing).toBe(true);
    await waitFor(() => expect(loader.loadSynthesizer).toHaveBeenCalled());
    act(() => report({ loaded: 50, total: 100 }));
    expect(result.current.status).toEqual({ phase: 'downloading', loaded: 50, total: 100 });
    act(() => report({ loaded: 100, total: 100 }));
    expect(result.current.status).toEqual({ phase: 'starting' });
    await act(async () => finishLoad());
    await waitFor(() => expect([...result.current.audio.keys()]).toEqual(['a', 'b']));
    expect(result.current.status).toEqual({ phase: 'idle' });
    expect(result.current.audio.get('a')).toMatchObject({ sampleRate: 22050 });
    expect(synth.speak.mock.calls.map(([text]) => text)).toEqual(reqs.map((r) => r.segments[0]!.text));
    expect(result.current.isPreparing).toBe(false);
  });

  test('lời đã đọc trước đó: dùng lại, không đọc lại', async () => {
    const synth = fakeSynth();
    loader.loadSynthesizer.mockResolvedValue(synth);
    const reqs = requests('a');
    const first = renderHook(() => useMachineVoices(reqs, true));
    await waitFor(() => expect(first.result.current.audio.size).toBe(1));
    first.unmount();
    loader.loadSynthesizer.mockClear();
    const second = renderHook(() => useMachineVoices(requests('a'), true));
    await waitFor(() => expect(second.result.current.audio.size).toBe(1));
    expect(loader.loadSynthesizer).not.toHaveBeenCalled();
    expect(synth.speak).toHaveBeenCalledTimes(1);
  });

  test('lỗi tải giọng: báo lỗi và chặn xuất (không ra video thiếu lời); thử lại thì chạy lại', async () => {
    loader.loadSynthesizer.mockRejectedValueOnce(new Error('mất mạng'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const reqs = requests('a');
    const { result } = renderHook(() => useMachineVoices(reqs, true));
    await waitFor(() => expect(result.current.status).toEqual({ phase: 'error', message: 'mất mạng' }));
    expect(result.current.isPreparing).toBe(true);
    loader.loadSynthesizer.mockResolvedValue(fakeSynth());
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.audio.size).toBe(1));
    expect(result.current.isPreparing).toBe(false);
  });

  test('vừa thu thêm một cảnh: cảnh còn lại dùng ngay âm thanh đã có, không "mất giọng" thoáng qua', async () => {
    loader.loadSynthesizer.mockResolvedValue(fakeSynth());
    const both = requests('a', 'b');
    const onlyB = both.slice(1);
    const { result, rerender } = renderHook(({ reqs }) => useMachineVoices(reqs, true), { initialProps: { reqs: both } });
    await waitFor(() => expect(result.current.audio.size).toBe(2));
    rerender({ reqs: onlyB });
    // Ngay lần vẽ đầu tiên sau khi đổi, không cần chờ.
    expect([...result.current.audio.keys()]).toEqual(['b']);
    expect(result.current.isPreparing).toBe(false);
  });

  test('kiểu trẻ em: đọc riêng (không dùng nhầm âm thanh giọng người lớn đã lưu), truyền kiểu giọng cho bộ đọc', async () => {
    const synth = fakeSynth();
    loader.loadSynthesizer.mockResolvedValue(synth);
    const reqs = requests('a');
    const { result, rerender } = renderHook(({ style }) => useMachineVoices(reqs, true, style), { initialProps: { style: 'adult' as 'adult' | 'child' } });
    await waitFor(() => expect(result.current.audio.size).toBe(1));
    rerender({ style: 'child' });
    expect(result.current.isPreparing).toBe(true);
    await waitFor(() => expect(result.current.audio.size).toBe(1));
    expect(synth.speak.mock.calls.map(([, style]) => style)).toEqual(['adult', 'child']);
    // Quay lại người lớn: có sẵn, không đọc lại.
    rerender({ style: 'adult' });
    expect(result.current.audio.size).toBe(1);
    expect(synth.speak).toHaveBeenCalledTimes(2);
  });

  test('đổi người đọc: đọc lại bằng người đọc mới, quay về người cũ thì dùng lại âm thanh đã lưu', async () => {
    const synth = fakeSynth();
    loader.loadSynthesizer.mockResolvedValue(synth);
    const reqs = requests('a');
    type Voice = 'ngoc-lan' | 'quang-huy';
    const { result, rerender } = renderHook(({ voice }) => useMachineVoices(reqs, true, 'adult', voice), { initialProps: { voice: 'ngoc-lan' as Voice } });
    await waitFor(() => expect(result.current.audio.size).toBe(1));
    rerender({ voice: 'quang-huy' });
    expect(result.current.isPreparing).toBe(true);
    await waitFor(() => expect(result.current.audio.size).toBe(1));
    expect(synth.speak.mock.calls.map(([, , voice]) => voice)).toEqual(['ngoc-lan', 'quang-huy']);
    rerender({ voice: 'ngoc-lan' });
    expect(result.current.audio.size).toBe(1);
    expect(synth.speak).toHaveBeenCalledTimes(2);
  });

  test('hỏi–đáp: câu hỏi của bạn nhỏ đọc giọng kiểu trẻ em, lời giảng giọng đã chọn; ghép thành một cảnh có khoảng lặng', async () => {
    const synth = fakeSynth();
    loader.loadSynthesizer.mockResolvedValue(synth);
    const reqs: MachineRequest[] = [{ sceneId: 'cam', segments: [{ text: `Sao vậy ${run}?`, speaker: 'child' }, { text: `Vì máy nhìn nhầm ${run}.` }] }];
    const { result } = renderHook(() => useMachineVoices(reqs, true, 'adult'));
    await waitFor(() => expect(result.current.audio.size).toBe(1));
    // Câu hỏi đọc kiểu trẻ em chậm hơn chút ('child-question').
    expect(synth.speak.mock.calls.map(([, style]) => style)).toEqual(['child-question', 'adult']);
    const [q, a] = reqs[0]!.segments.map((s) => s.text.length);
    // Hai đoạn + khoảng lặng 0,3 giây giữa người hỏi và người trả lời.
    expect(result.current.audio.get('cam')!.samples.length).toBe(q! + a! + Math.round(0.3 * 22050));
  });

  test('hai lượt cùng cần một câu (người dùng đổi lựa chọn giữa chừng): chỉ đọc một lần', async () => {
    const synth = fakeSynth();
    let release: () => void = () => {};
    synth.speak.mockImplementation(
      (text: string) => new Promise<Float32Array>((resolve) => (release = () => resolve(Float32Array.from({ length: text.length })))),
    );
    loader.loadSynthesizer.mockResolvedValue(synth);
    const reqs = requests('a');
    const first = renderHook(() => useMachineVoices(reqs, true));
    await waitFor(() => expect(synth.speak).toHaveBeenCalledTimes(1));
    first.unmount();
    const second = renderHook(() => useMachineVoices(requests('a'), true));
    await act(async () => release());
    await waitFor(() => expect(second.result.current.audio.size).toBe(1));
    expect(synth.speak).toHaveBeenCalledTimes(1);
  });
});
