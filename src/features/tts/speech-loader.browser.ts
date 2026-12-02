/**
 * Mở giọng máy khi cần (người dùng chọn "Giọng máy"): một Web Worker dùng chung cho cả ứng dụng,
 * nhiều nơi cùng chờ thì cùng nhận tiến độ tải. Nơi dùng chỉ nhận `Synthesizer` (không tự tắt được
 * worker dùng chung); muốn giải phóng bộ nhớ thì gọi `unloadSynthesizer`.
 */
import type { PortLike } from '@/core/ml/worker-protocol';
import { connectSynthesizer, type DownloadProgress, type RemoteSynthesizer, type Synthesizer } from '@/core/tts/speech-protocol';
import { ORT_WASM_URL } from './ort-wasm';
import { VOICE_MODEL_URL } from './voice-files';

let synthPromise: Promise<RemoteSynthesizer> | null = null;
const listeners = new Set<(p: DownloadProgress) => void>();

function start(): Promise<RemoteSynthesizer> {
  const worker = new Worker(new URL('./speech-worker.browser.ts', import.meta.url), { type: 'module', name: 'lup-tts' });
  const connecting = connectSynthesizer(worker as unknown as PortLike, () => worker.terminate(), (p) => listeners.forEach((l) => l(p)));
  const current = connecting.then(
    (synth) => {
      // Worker sập sau khi đã chạy (ví dụ hết bộ nhớ): dừng hẳn, lần gọi sau tạo worker mới.
      worker.addEventListener('error', () => {
        synth.dispose();
        if (synthPromise === current) synthPromise = null;
      });
      return synth;
    },
    (error: unknown) => {
      worker.terminate();
      if (synthPromise === current) synthPromise = null; // cho phép thử lại (ví dụ khi có mạng trở lại)
      throw error;
    },
  );
  return current;
}

/** Tải (lần đầu) và khởi động giọng máy. `onProgress` nhận tiến độ tải tới khi xong. */
export async function loadSynthesizer(onProgress?: (p: DownloadProgress) => void): Promise<Synthesizer> {
  if (onProgress) listeners.add(onProgress);
  synthPromise ??= start();
  try {
    const { sampleRate, speak } = await synthPromise;
    return { sampleRate, speak };
  } finally {
    if (onProgress) listeners.delete(onProgress);
  }
}

/** Tắt giọng máy, trả lại bộ nhớ (~100 MB khi chạy). Lần dùng sau sẽ khởi động lại (đọc mô hình từ cache). */
export function unloadSynthesizer(): void {
  const current = synthPromise;
  synthPromise = null;
  void current?.then((synth) => synth.dispose(), () => undefined);
}

/** Mọi tệp của giọng đã nằm trong bộ nhớ đệm (dùng được khi mất mạng, không phải tải lại). */
export async function isVoiceDownloaded(): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  const cached = (url: string) => caches.match(new URL(url, location.href).href, { ignoreVary: true });
  const hits = await Promise.all([cached(VOICE_MODEL_URL), cached(ORT_WASM_URL)]);
  return hits.every((hit) => hit !== undefined);
}
