/**
 * Giọng máy cho video bài giảng: cảnh nào đọc bằng giọng máy, đọc chữ gì, và ghi công giọng máy.
 * Giọng thu của người dùng luôn được ưu tiên; giọng máy chỉ lấp các cảnh chưa thu.
 */
import type { TFunction } from 'i18next';
import type { VoiceStyle } from '@/core/tts/voice-style';
import type { ImageCredit } from '@/storage/db';
import { CREDITS_PAGE_SECONDS, creditPages, type LectureScene, type LectureScript, type NarrationLine } from '../lecture-script';

/** Giọng đọc của video: không có giọng (chỉ phụ đề), chỉ giọng thu, hoặc giọng thu + giọng máy cho cảnh chưa thu. */
export type VoiceMode = 'none' | 'recorded' | 'machine';

/** Một đoạn lời liền nhau cùng một người nói. */
export interface MachineSegment {
  /** Lời đọc (số đã viết bằng chữ). */
  readonly text: string;
  /** 'child': câu hỏi của bạn nhỏ (hỏi–đáp); không có: lời giảng. */
  readonly speaker?: 'child';
}

export interface MachineRequest {
  readonly sceneId: string;
  readonly segments: readonly MachineSegment[];
}

/** Gộp các câu liền nhau cùng người nói thành một đoạn (đọc liền mạch, ít lần chạy mô hình). */
function segmentsOf(scene: LectureScene): MachineSegment[] {
  const segments: MachineSegment[] = [];
  for (const line of scene.lines) {
    const last = segments.at(-1);
    if (last && last.speaker === line.speaker) segments[segments.length - 1] = { ...last, text: `${last.text} ${line.spoken}` };
    else segments.push(line.speaker ? { text: line.spoken, speaker: line.speaker } : { text: line.spoken });
  }
  return segments;
}

/** Giọng máy hiện chỉ có tiếng Việt (giọng Piper VPBank, 5 người đọc). */
export function canUseMachineVoice(language: string): boolean {
  return language.toLowerCase().startsWith('vi');
}

/** Cảnh có lời mà chưa có giọng thu: giọng máy đọc lời `spoken` (không phải phụ đề) của cả cảnh. */
export function machineRequests(script: LectureScript, recorded: ReadonlySet<string>): MachineRequest[] {
  if (!canUseMachineVoice(script.language)) return [];
  return script.scenes
    .filter((scene) => scene.lines.length > 0 && !recorded.has(scene.id))
    .map((scene) => ({ sceneId: scene.id, segments: segmentsOf(scene) }));
}

/** Cảnh có câu hỏi của bạn nhỏ trong chế độ hỏi–đáp (câu hỏi ở lecture.dialogue.<cảnh>). */
const DIALOGUE_SCENES = new Set([
  'data', 'pixels', 'quality', 'data-check', 'backgrounds', 'network', 'features', 'embedding', 'training',
  'prototypes', 'experiments', 'evaluation', 'mistakes', 'cam', 'new-image', 'odd-image', 'limits', 'summary',
]);

/**
 * Hỏi–đáp: mở đầu mỗi cảnh chính bằng một câu hỏi ngắn của bạn nhỏ (giọng máy kiểu trẻ em),
 * lời giảng là câu trả lời (giọng người lớn). Chỉ thêm vào cảnh chưa có giọng thu: bản thu đã khớp lời cũ.
 * Trả về kịch bản mới, không sửa kịch bản cũ.
 */
export function withDialogue(script: LectureScript, recorded: ReadonlySet<string>, t: TFunction): LectureScript {
  if (!canUseMachineVoice(script.language)) return script;
  const scenes = script.scenes.map((scene) => {
    if (!DIALOGUE_SCENES.has(scene.id) || scene.lines.length === 0 || recorded.has(scene.id)) return scene;
    const question = t(`lecture.dialogue.${scene.id}`, { defaultValue: '' });
    if (question === '') return scene;
    const line: NarrationLine = { display: question, spoken: question, speaker: 'child' };
    return { ...scene, lines: [line, ...scene.lines] };
  });
  return { ...script, scenes };
}

/**
 * Ghi công giọng máy: giọng Piper của VPBank (MIT) và hai mô hình đã đọc ra dữ liệu học của nó
 * (OmniVoice, VoxCPM2, Apache-2.0). Ghi rõ thay đổi của LUP Machine: lượng tử hóa, nâng cao độ khi dùng kiểu trẻ em.
 */
export function voiceCredits(t: TFunction, style: VoiceStyle = 'adult'): ImageCredit[] {
  const apache = { license: 'Apache-2.0', licenseUrl: 'https://www.apache.org/licenses/LICENSE-2.0' };
  return [
    { author: t(style !== 'adult' ? 'lecture.voice.machineCreditModelChild' : 'lecture.voice.machineCreditModel'), source: 'huggingface.co/CakeByVPBank/piper-pgl-v4-vi_VN-version39_epoch39', license: 'MIT', licenseUrl: 'https://opensource.org/license/mit' },
    { author: t('lecture.voice.machineCreditOmniVoice'), source: 'github.com/k2-fsa/OmniVoice', ...apache },
    { author: t('lecture.voice.machineCreditVoxCpm'), source: 'github.com/OpenBMB/VoxCPM', ...apache },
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
