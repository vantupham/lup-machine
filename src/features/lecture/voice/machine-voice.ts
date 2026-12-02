/**
 * Giọng máy cho video bài giảng: cảnh nào đọc bằng giọng máy, đọc chữ gì, và ghi công giọng máy.
 * Giọng thu của người dùng luôn được ưu tiên; giọng máy chỉ lấp các cảnh chưa thu.
 */
import type { TFunction } from 'i18next';
import type { VoiceStyle } from '@/core/tts/voice-style';
import type { ImageCredit } from '@/storage/db';
import { CREDITS_PAGE_SECONDS, creditPages, type LectureScene, type LectureScript } from '../lecture-script';

/** Giọng đọc của video: không có giọng (chỉ phụ đề), chỉ giọng thu, hoặc giọng thu + giọng máy cho cảnh chưa thu. */
export type VoiceMode = 'none' | 'recorded' | 'machine';

export interface MachineRequest {
  readonly sceneId: string;
  /** Lời đọc của cả cảnh (số đã viết bằng chữ). */
  readonly text: string;
}

/** Giọng máy hiện chỉ có tiếng Việt (giọng Piper vais1000). */
export function canUseMachineVoice(language: string): boolean {
  return language.toLowerCase().startsWith('vi');
}

/** Cảnh có lời mà chưa có giọng thu: giọng máy đọc lời `spoken` (không phải phụ đề) của cả cảnh. */
export function machineRequests(script: LectureScript, recorded: ReadonlySet<string>): MachineRequest[] {
  if (!canUseMachineVoice(script.language)) return [];
  return script.scenes
    .filter((scene) => scene.lines.length > 0 && !recorded.has(scene.id))
    .map((scene) => ({ sceneId: scene.id, text: scene.lines.map((line) => line.spoken).join(' ') }));
}

/** Ghi công giọng máy (yêu cầu của CC BY): dữ liệu giọng, giọng gốc để tinh chỉnh, và bản giọng Piper. */
export function voiceCredits(t: TFunction, style: VoiceStyle = 'adult'): ImageCredit[] {
  const ccBy = { license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' };
  return [
    { author: t('lecture.voice.machineCreditData'), source: 'ieee-dataport.org/documents/vais-1000-vietnamese-speech-synthesis-corpus', ...ccBy },
    { author: t('lecture.voice.machineCreditBase'), source: 'openslr.org/109', ...ccBy },
    // Kiểu trẻ em là giọng đã đổi cao độ: CC BY yêu cầu ghi rõ thay đổi.
    { author: t(style === 'child' ? 'lecture.voice.machineCreditModelChild' : 'lecture.voice.machineCreditModel'), source: 'huggingface.co/rhasspy/piper-voices', license: 'MIT', licenseUrl: 'https://opensource.org/license/mit' },
  ];
}

/**
 * Thêm ghi công giọng máy vào cảnh ghi công (tạo cảnh mới ngay trước cảnh kết nếu video chưa có ảnh cần ghi công).
 * Trả về kịch bản mới, không sửa kịch bản cũ.
 */
export function addVoiceCredits(script: LectureScript, credits: readonly ImageCredit[], title: string): LectureScript {
  if (credits.length === 0) return script;
  const existing = script.scenes.find((s) => s.visual.kind === 'credits');
  const all = [...(existing?.visual.kind === 'credits' ? existing.visual.credits : []), ...credits];
  const scene: LectureScene = {
    id: 'credits',
    // "Ghi công ảnh" → "Ghi công": cảnh giờ ghi công cả giọng máy.
    title,
    step: null,
    lines: [],
    visual: { kind: 'credits', credits: all, hasVoice: true },
    holdSeconds: creditPages(all.length) * CREDITS_PAGE_SECONDS,
  };
  const outroAt = script.scenes.findIndex((s) => s.visual.kind === 'outro');
  const scenes = existing
    ? script.scenes.map((s) => (s === existing ? scene : s))
    : outroAt >= 0
      ? [...script.scenes.slice(0, outroAt), scene, ...script.scenes.slice(outroAt)]
      : [...script.scenes, scene];
  return { ...script, scenes };
}
