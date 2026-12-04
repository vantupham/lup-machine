import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_MACHINE_VOICE, type MachineVoiceId } from '@/core/tts/machine-voices';
import type { DownloadProgress, Synthesizer } from '@/core/tts/speech-protocol';
import type { VoiceStyle } from '@/core/tts/voice-style';
import { loadSynthesizer } from '@/features/tts/speech-loader.browser';
import { getErrorMessage } from '@/ui/error-message';
import type { MachineRequest, MachineSegment } from './machine-voice';

export interface MachineAudio {
  readonly samples: Float32Array;
  readonly sampleRate: number;
}

export type MachineStatus =
  | { readonly phase: 'idle' }
  | { readonly phase: 'downloading'; readonly loaded: number; readonly total: number | null }
  | { readonly phase: 'starting' }
  | { readonly phase: 'generating'; readonly done: number; readonly total: number }
  | { readonly phase: 'ready' }
  | { readonly phase: 'error'; readonly message: string };

// ───────── bộ nhớ đệm: đổi khổ, đổi mức, mở lại bảng video hay thu thêm cảnh không phải đọc lại ─────────

/** Tối đa ~64 MB âm thanh (22 050 Hz × 4 byte ≈ 12 phút lời giảng); quá thì bỏ lời dùng lâu nhất. */
const CACHE_BYTES = 64 * 1024 * 1024;
const cache = new Map<string, MachineAudio>();
let cachedBytes = 0;
/** Lời đang được đọc: lượt chạy mới (người dùng vừa đổi lựa chọn) chờ chung, không đọc lại lần nữa. */
const inFlight = new Map<string, Promise<MachineAudio>>();

function lookup(text: string): MachineAudio | undefined {
  const hit = cache.get(text);
  if (hit) {
    // Đưa lên cuối: Map giữ thứ tự chèn, phần tử đầu là phần tử dùng lâu nhất.
    cache.delete(text);
    cache.set(text, hit);
  }
  return hit;
}

function remember(text: string, audio: MachineAudio): void {
  cache.set(text, audio);
  cachedBytes += audio.samples.byteLength;
  for (const [oldText, old] of cache) {
    if (cachedBytes <= CACHE_BYTES || oldText === text) break;
    cache.delete(oldText);
    cachedBytes -= old.samples.byteLength;
  }
}

/** Người đọc và kiểu giọng: cùng lời nhưng khác một trong hai là hai bản âm thanh khác nhau. */
interface Voicing {
  readonly voice: MachineVoiceId;
  readonly style: VoiceStyle;
}

const cacheKey = ({ voice, style }: Voicing, text: string): string => `${voice}\n${style}\n${text}`;

function speakOnce(synth: Synthesizer, voicing: Voicing, text: string): Promise<MachineAudio> {
  const key = cacheKey(voicing, text);
  const running = inFlight.get(key);
  if (running) return running;
  const job = synth
    .speak(text, voicing.style, voicing.voice)
    .then((samples) => {
      const audio = { samples, sampleRate: synth.sampleRate };
      remember(key, audio);
      return audio;
    })
    .finally(() => inFlight.delete(key));
  inFlight.set(key, job);
  return job;
}

/** Mọi cảnh đã có sẵn âm thanh trong bộ nhớ đệm: dùng ngay, không chờ (không làm video "mất giọng" thoáng qua). */
function fromCache(requests: readonly MachineRequest[], voicing: Voicing): ReadonlyMap<string, MachineAudio> | null {
  const audio = new Map<string, MachineAudio>();
  for (const r of requests) {
    const hit = cachedScene(r, voicing);
    if (!hit) return null;
    audio.set(r.sceneId, hit);
  }
  return audio;
}

// ─────────────────────────────────────── hook ───────────────────────────────────────

interface Result {
  /** Khóa của danh sách yêu cầu mà kết quả này thuộc về (bỏ kết quả cũ khi yêu cầu đổi). */
  readonly key: string;
  readonly audio: ReadonlyMap<string, MachineAudio>;
}

const EMPTY: ReadonlyMap<string, MachineAudio> = new Map();

/** Chỉ báo "đang tải" khi thật sự phải tải (giọng đã lưu thì xong gần như ngay). */
const downloading = (p: DownloadProgress): MachineStatus =>
  p.total !== null && p.loaded >= p.total ? { phase: 'starting' } : { phase: 'downloading', loaded: p.loaded, total: p.total };

/** Khoảng lặng giữa câu hỏi của bạn nhỏ và lời giảng (đổi người nói). */
const SPEAKER_GAP_SECONDS = 0.3;

/** Giọng của một đoạn: câu hỏi của bạn nhỏ luôn kiểu trẻ em, đọc chậm hơn chút; lời giảng theo lựa chọn. Cùng người đọc. */
const voicingOf = (segment: MachineSegment, voicing: Voicing): Voicing =>
  segment.speaker === 'child' ? { voice: voicing.voice, style: 'child-question' } : voicing;

/** Ghép âm thanh các đoạn của một cảnh, chèn khoảng lặng ngắn khi đổi người nói. */
function joinSegments(parts: readonly MachineAudio[]): MachineAudio {
  const sampleRate = parts[0]?.sampleRate ?? 22050;
  const gap = Math.round(SPEAKER_GAP_SECONDS * sampleRate);
  const samples = new Float32Array(parts.reduce((s, p) => s + p.samples.length, 0) + gap * Math.max(0, parts.length - 1));
  let offset = 0;
  parts.forEach((part, i) => {
    if (i > 0) offset += gap;
    samples.set(part.samples, offset);
    offset += part.samples.length;
  });
  return { samples, sampleRate };
}

function cachedScene(request: MachineRequest, voicing: Voicing): MachineAudio | null {
  const parts = request.segments.map((s) => lookup(cacheKey(voicingOf(s, voicing), s.text)));
  return parts.every((p): p is MachineAudio => p !== undefined) ? joinSegments(parts) : null;
}

async function generate(requests: readonly MachineRequest[], voicing: Voicing, update: (s: MachineStatus) => void, isActive: () => boolean) {
  const audio = new Map<string, MachineAudio>();
  const todo = requests.filter((r) => {
    const hit = cachedScene(r, voicing);
    if (hit) audio.set(r.sceneId, hit);
    return !hit;
  });
  if (todo.length === 0) return audio;
  update({ phase: 'starting' });
  const synth = await loadSynthesizer((p) => update(downloading(p)));
  for (const [i, request] of todo.entries()) {
    if (!isActive()) return null;
    update({ phase: 'generating', done: i, total: todo.length });
    // Giữ kết quả ngay trong lượt này: bộ nhớ đệm có thể đã bỏ bớt khi lời giảng rất dài.
    const parts: MachineAudio[] = [];
    for (const segment of request.segments) parts.push(await speakOnce(synth, voicingOf(segment, voicing), segment.text));
    audio.set(request.sceneId, joinSegments(parts));
  }
  return audio;
}

/**
 * Giọng máy đọc các cảnh chưa thu: tải giọng (lần đầu), rồi đọc lần lượt từng cảnh.
 * `enabled` = false thì không tải gì (người dùng chưa chọn giọng máy).
 */
export function useMachineVoices(
  requests: readonly MachineRequest[],
  enabled: boolean,
  style: VoiceStyle = 'adult',
  voice: MachineVoiceId = DEFAULT_MACHINE_VOICE,
) {
  // Khóa theo NỘI DUNG yêu cầu, người đọc và kiểu giọng: cùng lời thì không chạy lại dù mảng được tạo mới.
  const key = useMemo(() => JSON.stringify({ voicing: { voice, style }, requests }), [voice, style, requests]);
  const [result, setResult] = useState<Result | null>(null);
  const [status, setStatus] = useState<{ readonly key: string; readonly value: MachineStatus } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const isNeeded = enabled && requests.length > 0;
  const cached = useMemo(() => (isNeeded ? fromCache(requests, { voice, style }) : null), [isNeeded, requests, voice, style]);

  useEffect(() => {
    if (!isNeeded || cached) return;
    let isActive = true;
    const update = (value: MachineStatus) => isActive && setStatus({ key, value });
    const job = JSON.parse(key) as { voicing: Voicing; requests: MachineRequest[] };
    generate(job.requests, job.voicing, update, () => isActive)
      .then((audio) => {
        if (!isActive || !audio) return;
        setResult({ key, audio });
        setStatus({ key, value: { phase: 'ready' } });
      })
      .catch((e: unknown) => {
        console.error('Không dùng được giọng máy', e);
        update({ phase: 'error', message: getErrorMessage(e) });
      });
    return () => {
      isActive = false;
    };
  }, [key, isNeeded, cached, attempt]);

  const audio = !isNeeded ? EMPTY : (cached ?? (result?.key === key ? result.audio : null));
  const current = status?.key === key ? status.value : ({ phase: 'starting' } as const);
  return {
    audio: audio ?? EMPTY,
    status: !isNeeded || audio ? ({ phase: 'idle' } as const) : current,
    /** Chưa đủ giọng máy (đang tải, đang đọc, hoặc lỗi): không cho xuất video thiếu lời khi người dùng đã chọn giọng máy. */
    isPreparing: isNeeded && audio === null,
    retry: () => setAttempt((n) => n + 1),
  };
}
