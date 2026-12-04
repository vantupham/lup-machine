/**
 * Chạy giọng Piper (VITS) bằng onnxruntime: chữ Việt → âm vị → id → âm thanh.
 * Nhận mô-đun onnxruntime làm tham số để cùng một mã chạy trong Web Worker (trình duyệt)
 * và trong kiểm thử Node với mô hình thật.
 */
import type { InferenceSession, Tensor } from 'onnxruntime-web';
import { z } from 'zod';
import { chunkSentences } from '@/core/tts/chunk-sentences';
import { DEFAULT_MACHINE_VOICE, speakerIdOf, type MachineVoiceId } from '@/core/tts/machine-voices';
import { sentenceToIds, type PhonemeIdMap } from '@/core/tts/piper-ids';
import type { Synthesizer } from '@/core/tts/speech-protocol';
import { phonemizeVi } from '@/core/tts/vi-g2p';
import { speedUp, styleLength, styleSpeed, type VoiceStyle } from '@/core/tts/voice-style';

/** Khoảng lặng giữa hai câu trong cùng một lời giảng. */
export const SENTENCE_GAP_SECONDS = 0.2;

export interface VoiceConfig {
  readonly sampleRate: number;
  readonly noiseScale: number;
  readonly lengthScale: number;
  readonly noiseW: number;
  /** Số người đọc của mô hình: > 1 thì mô hình cần thêm đầu vào `sid`. */
  readonly numSpeakers: number;
  readonly idMap: PhonemeIdMap;
}

const VoiceConfigSchema = z.object({
  audio: z.object({ sample_rate: z.number().int().positive() }),
  inference: z.object({ noise_scale: z.number(), length_scale: z.number().positive(), noise_w: z.number() }),
  num_speakers: z.number().int().positive().default(1),
  phoneme_id_map: z.record(z.string(), z.array(z.number().int().nonnegative()).min(1)),
});

/** Đọc tệp .onnx.json của giọng; sai cấu trúc thì báo lỗi rõ ràng thay vì tạo âm thanh hỏng. */
export function parseVoiceConfig(raw: unknown): VoiceConfig {
  const parsed = VoiceConfigSchema.safeParse(raw);
  if (!parsed.success) throw new Error(`Tệp cấu hình giọng không hợp lệ: ${parsed.error.issues[0]?.message ?? ''}`);
  const { audio, inference, num_speakers, phoneme_id_map } = parsed.data;
  for (const required of ['^', '$', '_']) {
    if (!Object.hasOwn(phoneme_id_map, required)) throw new Error(`Tệp cấu hình giọng thiếu ký hiệu "${required}"`);
  }
  return {
    sampleRate: audio.sample_rate,
    noiseScale: inference.noise_scale,
    lengthScale: inference.length_scale,
    noiseW: inference.noise_w,
    numSpeakers: num_speakers,
    idMap: phoneme_id_map,
  };
}

/** Phần onnxruntime cần dùng (bản web trong trình duyệt, cùng API trong Node). */
export interface OrtLike {
  readonly InferenceSession: { create(model: Uint8Array): Promise<InferenceSession> };
  readonly Tensor: new (type: 'int64' | 'float32', data: BigInt64Array | Float32Array, dims: readonly number[]) => Tensor;
}

function concatWithGaps(parts: readonly Float32Array[], gapSamples: number): Float32Array {
  const total = parts.reduce((sum, p) => sum + p.length, 0) + gapSamples * Math.max(0, parts.length - 1);
  const out = new Float32Array(total);
  let offset = 0;
  parts.forEach((part, i) => {
    if (i > 0) offset += gapSamples;
    out.set(part, offset);
    offset += part.length;
  });
  return out;
}

interface ChunkOptions {
  readonly lengthScale: number;
  readonly voice: MachineVoiceId;
}

/** Số thứ tự người đọc cho mô hình nhiều người đọc; mô hình một người đọc không có đầu vào `sid`. */
function speakerFeed(ort: OrtLike, config: VoiceConfig, voice: MachineVoiceId): Record<string, Tensor> {
  if (config.numSpeakers <= 1) return {};
  const sid = speakerIdOf(voice);
  if (sid >= config.numSpeakers) throw new Error(`Mô hình giọng chỉ có ${config.numSpeakers} người đọc`);
  return { sid: new ort.Tensor('int64', BigInt64Array.from([BigInt(sid)]), [1]) };
}

async function runChunk(ort: OrtLike, session: InferenceSession, config: VoiceConfig, chunk: string, { lengthScale, voice }: ChunkOptions): Promise<Float32Array> {
  const ids = sentenceToIds(chunk, config.idMap);
  const feeds = {
    ...speakerFeed(ort, config, voice),
    input: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]),
    input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]),
    scales: new ort.Tensor('float32', Float32Array.from([config.noiseScale, lengthScale, config.noiseW]), [3]),
  };
  const { output } = await session.run(feeds);
  if (!output || !(output.data instanceof Float32Array)) throw new Error('Mô hình giọng không trả về âm thanh');
  // Sao chép: bộ nhớ của tensor thuộc về onnxruntime.
  return Float32Array.from(output.data);
}

export async function createPiperSynthesizer(ort: OrtLike, model: Uint8Array, config: VoiceConfig): Promise<Synthesizer> {
  const session = await ort.InferenceSession.create(model);
  const gapSamples = Math.round(SENTENCE_GAP_SECONDS * config.sampleRate);
  const speakOne = async (text: string, style: VoiceStyle, voice: MachineVoiceId): Promise<Float32Array> => {
    // Kiểu trẻ em: đọc chậm k lần rồi phát nhanh k lần (xem voice-style).
    const speed = styleSpeed(style);
    const parts: Float32Array[] = [];
    const options = { lengthScale: config.lengthScale * styleLength(style), voice };
    for (const chunk of chunkSentences(phonemizeVi(text))) parts.push(await runChunk(ort, session, config, chunk, options));
    return speedUp(concatWithGaps(parts, Math.round(gapSamples * speed)), speed);
  };
  // Một phiên onnxruntime không chạy được hai lần cùng lúc: xếp hàng mọi lời gọi (kể cả từ nhiều cảnh).
  // Chạy song song cũng không nhanh hơn (mô hình chạy một luồng) mà tốn thêm bộ nhớ.
  let queue: Promise<unknown> = Promise.resolve();
  return {
    sampleRate: config.sampleRate,
    speak: (text, style = 'adult', voice = DEFAULT_MACHINE_VOICE) => {
      const result = queue.then(() => speakOne(text, style, voice));
      queue = result.catch(() => undefined); // lỗi một câu không chặn các câu sau
      return result;
    },
  };
}
