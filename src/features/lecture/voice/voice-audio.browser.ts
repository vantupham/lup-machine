import { normalizeLoudness } from '@/core/lecture/loudness';
import { composeSoundtrack } from '@/core/lecture/soundtrack';
import type { LectureTimeline } from '../script-timeline';

/** Tần số lấy mẫu của dải lời đọc trong video (chuẩn của AAC/Opus). */
export const NARRATION_SAMPLE_RATE = 48_000;

/** Giải mã một bản thu (Opus/AAC…) thành AudioBuffer. Sao chép dữ liệu vì decodeAudioData "lấy mất" ArrayBuffer. */
export async function decodeVoice(audio: ArrayBuffer): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(1, 1, NARRATION_SAMPLE_RATE);
  return ctx.decodeAudioData(audio.slice(0));
}

/** Âm thanh mono (giọng máy, 22 050 Hz) → AudioBuffer; khi trộn, Web Audio tự đổi sang tần số của dải lời đọc. */
export function toAudioBuffer(samples: Float32Array, sampleRate: number): AudioBuffer {
  const buffer = new AudioBuffer({ length: Math.max(1, samples.length), numberOfChannels: 1, sampleRate });
  buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
  return buffer;
}

/** Nhạc nền và hiệu ứng (bật: luôn có dải âm thanh, kể cả video không lời). */
export interface SoundtrackOptions {
  /** Lúc con số chính của cảnh bật lên (giây): tiếng "ting". */
  readonly chimeTimes: readonly number[];
  /** Chọn vòng hợp âm (vd. băm tên dự án). */
  readonly seed: number;
}

/**
 * Trộn giọng từng cảnh thành MỘT dải lời đọc dài bằng cả video: bản thu của cảnh i bắt đầu đúng lúc cảnh i bắt đầu.
 * Âm lượng được chuẩn hóa (xem core/lecture/loudness). Không có cảnh nào được thu thì trả null (video không lời).
 */
export async function mixNarration(timeline: LectureTimeline, voices: ReadonlyMap<number, AudioBuffer>, soundtrack: SoundtrackOptions | null = null): Promise<AudioBuffer | null> {
  if (timeline.duration <= 0) return null;
  const narration = voices.size > 0 ? await mixVoices(timeline, voices) : null;
  if (!soundtrack) return narration;
  const samples = composeSoundtrack({
    sampleRate: NARRATION_SAMPLE_RATE,
    duration: timeline.duration,
    narration: narration ? narration.getChannelData(0) : null,
    sceneStarts: timeline.scenes.map((s) => s.start),
    chimeTimes: soundtrack.chimeTimes,
    seed: soundtrack.seed,
  });
  const out = new AudioBuffer({ length: samples.length, numberOfChannels: 1, sampleRate: NARRATION_SAMPLE_RATE });
  out.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
  return out;
}

/** Lời đọc của các cảnh, mỗi bản đặt đúng lúc cảnh bắt đầu, chuẩn âm lượng. */
async function mixVoices(timeline: LectureTimeline, voices: ReadonlyMap<number, AudioBuffer>): Promise<AudioBuffer> {
  const length = Math.ceil(timeline.duration * NARRATION_SAMPLE_RATE);
  const ctx = new OfflineAudioContext(1, length, NARRATION_SAMPLE_RATE);
  for (const [index, buffer] of voices) {
    const scene = timeline.scenes[index];
    if (!scene) continue;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(scene.start);
  }
  const mixed = await ctx.startRendering();
  // Âm lượng đều giữa các video (giọng thu to nhỏ khác nhau, giọng máy), gần chuẩn mạng xã hội.
  const normalized = normalizeLoudness(mixed.getChannelData(0), mixed.sampleRate);
  const out = new AudioBuffer({ length: mixed.length, numberOfChannels: 1, sampleRate: mixed.sampleRate });
  out.copyToChannel(normalized as Float32Array<ArrayBuffer>, 0);
  return out;
}

/** Cắt đoạn [from, to) giây của dải lời đọc thành một AudioBuffer mới (để đưa dần vào bộ mã hóa). */
export function sliceNarration(narration: AudioBuffer, from: number, to: number): AudioBuffer | null {
  const start = Math.max(0, Math.floor(from * narration.sampleRate));
  const end = Math.min(narration.length, Math.floor(to * narration.sampleRate));
  if (end <= start) return null;
  const chunk = new AudioBuffer({ length: end - start, numberOfChannels: 1, sampleRate: narration.sampleRate });
  chunk.copyToChannel(narration.getChannelData(0).subarray(start, end), 0);
  return chunk;
}
