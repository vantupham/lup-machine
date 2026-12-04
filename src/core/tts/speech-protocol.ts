/**
 * Giọng máy chạy trong Web Worker: tải mô hình (~26 MB) và tạo âm thanh không làm khựng giao diện.
 * Tệp này chỉ chứa GIAO THỨC tin nhắn (không phụ thuộc onnxruntime hay DOM) nên kiểm thử được:
 *  - phía worker: serveSynthesizer — tải giọng (báo tiến độ), nhận câu cần đọc, trả âm thanh;
 *  - phía giao diện: connectSynthesizer — trả về một Synthesizer "từ xa" dùng như bản chạy tại chỗ.
 * Âm thanh được CHUYỂN GIAO về luồng giao diện (không tốn bản sao).
 */
import type { PortLike } from '@/core/ml/worker-protocol';
import { DEFAULT_MACHINE_VOICE, isMachineVoiceId, type MachineVoiceId } from './machine-voices';
import type { VoiceStyle } from './voice-style';

export interface Synthesizer {
  /** Tần số lấy mẫu của âm thanh trả về (Hz). */
  readonly sampleRate: number;
  /**
   * Đọc một đoạn lời giảng tiếng Việt → âm thanh mono, giá trị trong [-1, 1]. Chữ không đọc được → mảng rỗng.
   * `style` mặc định là giọng người lớn; `voice` (người đọc) mặc định là Ngọc Lan.
   */
  speak(text: string, style?: VoiceStyle, voice?: MachineVoiceId): Promise<Float32Array>;
}

export interface DownloadProgress {
  readonly loaded: number;
  /** null khi máy chủ không báo kích thước. */
  readonly total: number | null;
}

export interface RemoteSynthesizer extends Synthesizer {
  dispose(): void;
}

type RequestBody = { readonly kind: 'init' } | { readonly kind: 'speak'; readonly text: string; readonly style: VoiceStyle; readonly voice: MachineVoiceId };
type Request = RequestBody & { readonly id: number };
type Response =
  | { readonly id: number; readonly kind: 'progress'; readonly progress: DownloadProgress }
  | { readonly id: number; readonly kind: 'result'; readonly value: unknown }
  | { readonly id: number; readonly kind: 'error'; readonly message: string };

const REQUEST_KINDS = new Set(['init', 'speak']);
const RESPONSE_KINDS = new Set(['progress', 'result', 'error']);

function hasIdAndKind(value: unknown, kinds: ReadonlySet<string>): value is { id: number; kind: string } {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as { id?: unknown; kind?: unknown };
  return typeof v.id === 'number' && typeof v.kind === 'string' && kinds.has(v.kind);
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

// ───────────────────────────── phía worker ─────────────────────────────

export function serveSynthesizer(port: PortLike, create: (onProgress: (p: DownloadProgress) => void) => Promise<Synthesizer>): void {
  let ready: Promise<Synthesizer> | null = null;
  const boot = (onProgress: (p: DownloadProgress) => void): Promise<Synthesizer> => {
    ready ??= create(onProgress).catch((error: unknown) => {
      ready = null; // cho phép thử lại (ví dụ mất mạng giữa chừng)
      throw error;
    });
    return ready;
  };

  async function handle(request: Request): Promise<{ value: unknown; transfer: ArrayBuffer[] }> {
    const synth = await boot((progress) => port.postMessage({ id: request.id, kind: 'progress', progress }));
    if (request.kind === 'init') return { value: synth.sampleRate, transfer: [] };
    if (typeof request.text !== 'string') throw new Error('Thiếu chữ cần đọc');
    // Tin nhắn lạ (kiểu giọng, người đọc không biết) thì đọc giọng người lớn, người đọc mặc định, không tin dữ liệu từ ngoài.
    const style = request.style === 'child' || request.style === 'child-question' ? request.style : 'adult';
    const voice = isMachineVoiceId(request.voice) ? request.voice : DEFAULT_MACHINE_VOICE;
    const samples = await synth.speak(request.text, style, voice);
    return { value: samples, transfer: [samples.buffer as ArrayBuffer] };
  }

  port.addEventListener('message', (event) => {
    if (!hasIdAndKind(event.data, REQUEST_KINDS)) return;
    const request = event.data as Request;
    handle(request).then(
      ({ value, transfer }) => port.postMessage({ id: request.id, kind: 'result', value }, transfer),
      (error: unknown) => port.postMessage({ id: request.id, kind: 'error', message: messageOf(error) }),
    );
  });
}

// ──────────────────────────── phía giao diện ────────────────────────────

interface Pending {
  readonly resolve: (value: unknown) => void;
  readonly reject: (error: Error) => void;
}

/** Kết nối tới worker, chờ tải và khởi động giọng xong (báo tiến độ tải qua `onProgress`). */
export async function connectSynthesizer(
  port: PortLike,
  terminate: () => void,
  onProgress: (p: DownloadProgress) => void = () => {},
): Promise<RemoteSynthesizer> {
  const pending = new Map<number, Pending>();
  let nextId = 1;
  let stopped: Error | null = null;

  const stop = (reason: Error): void => {
    stopped = reason;
    pending.forEach((p) => p.reject(reason));
    pending.clear();
  };

  port.addEventListener('message', (event) => {
    if (!hasIdAndKind(event.data, RESPONSE_KINDS)) return;
    const response = event.data as Response;
    const entry = pending.get(response.id);
    if (!entry) return;
    if (response.kind === 'progress') {
      onProgress(response.progress);
      return;
    }
    pending.delete(response.id);
    if (response.kind === 'result') entry.resolve(response.value);
    else entry.reject(new Error(response.message));
  });
  port.addEventListener('error', () => stop(new Error('Web Worker giọng máy đã dừng đột ngột')));

  function call<T>(body: RequestBody): Promise<T> {
    if (stopped) return Promise.reject(stopped);
    const id = nextId++;
    return new Promise<T>((resolve, reject) => {
      pending.set(id, { resolve: resolve as (value: unknown) => void, reject });
      port.postMessage({ ...body, id });
    });
  }

  const sampleRate = await call<number>({ kind: 'init' });
  return {
    sampleRate,
    speak: (text, style = 'adult', voice = DEFAULT_MACHINE_VOICE) => call<Float32Array>({ kind: 'speak', text, style, voice }),
    dispose: () => {
      stop(new Error('Giọng máy đã được tắt'));
      terminate();
    },
  };
}
