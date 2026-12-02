import type { DownloadProgress } from '@/core/tts/speech-protocol';

/**
 * Tải một tệp lớn (mô hình giọng ~18 MB) và báo tiến độ theo từng phần nhận được.
 * Service worker lưu lại tệp sau lần tải đầu (thư mục tts/ là loại "tải khi cần"), nên lần sau đọc từ máy.
 */
export async function fetchWithProgress(
  url: string,
  onProgress: (p: DownloadProgress) => void,
  options: { readonly expectedBytes?: number; readonly fetchImpl?: typeof fetch } = {},
): Promise<Uint8Array> {
  const response = await (options.fetchImpl ?? fetch)(url);
  if (!response.ok) throw new Error(`Không tải được giọng máy (${response.status})`);
  const header = Number(response.headers.get('content-length'));
  // Máy chủ nén gzip (GitHub Pages) thì content-length là cỡ đã nén, không so được với số byte nhận:
  // dùng cỡ tệp biết trước, không có thì để null (thanh tiến độ chạy không xác định).
  const exact = Number.isFinite(header) && header > 0 && !response.headers.get('content-encoding') ? header : null;
  const total = exact ?? options.expectedBytes ?? null;
  if (!response.body) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    onProgress({ loaded: bytes.length, total: bytes.length });
    return bytes;
  }
  return readAll(response.body.getReader(), total, onProgress);
}

/** Bộ đệm ban đầu khi không biết cỡ tệp; đầy thì gấp đôi. */
const INITIAL_BUFFER_BYTES = 1 << 20;

/**
 * Ghi thẳng vào một bộ đệm cấp sẵn theo cỡ dự kiến (không giữ từng phần rồi ghép lại):
 * với mô hình 18 MB, bộ nhớ đỉnh lúc tải ~1 bản thay vì ~2 bản — đáng kể trên máy yếu.
 */
async function readAll(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  total: number | null,
  onProgress: (p: DownloadProgress) => void,
): Promise<Uint8Array> {
  let buffer = new Uint8Array(total ?? INITIAL_BUFFER_BYTES);
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (loaded + value.length > buffer.length) {
      const grown = new Uint8Array(Math.max(buffer.length * 2, loaded + value.length));
      grown.set(buffer.subarray(0, loaded));
      buffer = grown;
    }
    buffer.set(value, loaded);
    loaded += value.length;
    // Cỡ dự kiến sai (nhỏ hơn thực tế): không báo vượt 100%.
    onProgress({ loaded, total: total === null ? null : Math.max(total, loaded) });
  }
  return loaded === buffer.length ? buffer : buffer.slice(0, loaded);
}
