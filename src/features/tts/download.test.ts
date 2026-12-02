import type { DownloadProgress } from '@/core/tts/speech-protocol';
import { fetchWithProgress } from './download';

function streamOf(parts: readonly number[][]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      parts.forEach((p) => controller.enqueue(Uint8Array.from(p)));
      controller.close();
    },
  });
}

const fakeFetch = (response: Response) => vi.fn(async () => response) as unknown as typeof fetch;

describe('fetchWithProgress', () => {
  test('ghép các phần nhận được và báo tiến độ có tổng dung lượng', async () => {
    const progress: DownloadProgress[] = [];
    const response = new Response(streamOf([[1, 2], [3], [4, 5, 6]]), { headers: { 'content-length': '6' } });
    const bytes = await fetchWithProgress('x', (p) => progress.push(p), { fetchImpl: fakeFetch(response) });
    expect(Array.from(bytes)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(progress).toEqual([
      { loaded: 2, total: 6 },
      { loaded: 3, total: 6 },
      { loaded: 6, total: 6 },
    ]);
  });

  test('không biết tổng (thiếu content-length hoặc đã nén gzip): total = null', async () => {
    const progress: DownloadProgress[] = [];
    const gzip = new Response(streamOf([[1]]), { headers: { 'content-length': '1', 'content-encoding': 'gzip' } });
    await fetchWithProgress('x', (p) => progress.push(p), { fetchImpl: fakeFetch(gzip) });
    await fetchWithProgress('x', (p) => progress.push(p), { fetchImpl: fakeFetch(new Response(streamOf([[1]]))) });
    expect(progress.map((p) => p.total)).toEqual([null, null]);
  });

  test('đã nén gzip nhưng biết trước cỡ tệp: dùng cỡ biết trước làm tổng', async () => {
    const progress: DownloadProgress[] = [];
    const gzip = new Response(streamOf([[1, 2]]), { headers: { 'content-length': '1', 'content-encoding': 'gzip' } });
    await fetchWithProgress('x', (p) => progress.push(p), { fetchImpl: fakeFetch(gzip), expectedBytes: 2 });
    expect(progress).toEqual([{ loaded: 2, total: 2 }]);
  });

  test('cỡ dự kiến sai: vẫn nhận đủ dữ liệu, tiến độ không vượt 100%', async () => {
    const progress: DownloadProgress[] = [];
    const big = Array.from({ length: 5 }, (_, i) => Array.from({ length: 300_000 }, () => i));
    const bytes = await fetchWithProgress('x', (p) => progress.push(p), { fetchImpl: fakeFetch(new Response(streamOf(big))), expectedBytes: 10 });
    expect(bytes.length).toBe(1_500_000);
    expect(bytes[1_499_999]).toBe(4);
    expect(progress.every((p) => p.total !== null && p.loaded <= p.total)).toBe(true);
    // Không biết cỡ: bộ đệm tự lớn lên khi tệp lớn hơn 1 MB.
    const unknown = await fetchWithProgress('x', () => {}, { fetchImpl: fakeFetch(new Response(streamOf(big))) });
    expect(Array.from(unknown.subarray(299_999, 300_001))).toEqual([0, 1]);
  });

  test('máy chủ báo lỗi: ném lỗi có mã trạng thái', async () => {
    await expect(fetchWithProgress('x', () => {}, { fetchImpl: fakeFetch(new Response('', { status: 404 })) })).rejects.toThrow('404');
  });

  test('phản hồi không có luồng dữ liệu: đọc một lần', async () => {
    const response = { ok: true, status: 200, headers: new Headers(), body: null, arrayBuffer: async () => Uint8Array.from([7, 8]).buffer };
    const progress: DownloadProgress[] = [];
    const bytes = await fetchWithProgress('x', (p) => progress.push(p), { fetchImpl: fakeFetch(response as unknown as Response) });
    expect(Array.from(bytes)).toEqual([7, 8]);
    expect(progress).toEqual([{ loaded: 2, total: 2 }]);
  });
});
