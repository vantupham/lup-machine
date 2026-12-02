import i18n from '@/i18n';
import type { ImageCredit } from '@/storage/db';
import type { LectureScene, LectureScript } from '../lecture-script';
import { addVoiceCredits, canUseMachineVoice, machineRequests, voiceCredits } from './machine-voice';

const vi = i18n.getFixedT('vi');

const line = (display: string, spoken = display) => ({ display, spoken });
const TEXT_VISUAL = { kind: 'summary' } as unknown as LectureScene['visual'];
const scene = (id: string, lines: ReturnType<typeof line>[], visual: LectureScene['visual'] = id === 'outro' ? { kind: 'outro' } : TEXT_VISUAL): LectureScene =>
  ({ id, title: id, step: null, lines, visual }) as unknown as LectureScene;

const photo: ImageCredit = { author: 'An', source: 'flickr.com/1', license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/' };

function script(scenes: readonly LectureScene[], language = 'vi'): LectureScript {
  return { language, level: 'explore', scenes, images: [] };
}

describe('machineRequests', () => {
  const s = script([
    scene('title', [line('Lá 72,2%', 'Lá bảy mươi hai phẩy hai phần trăm'), line('Xin chào.')]),
    scene('data', [line('Ba lớp.')]),
    scene('outro', []),
  ]);

  test('đọc lời spoken (số viết bằng chữ) của cả cảnh, bỏ cảnh không lời', () => {
    expect(machineRequests(s, new Set())).toEqual([
      { sceneId: 'title', text: 'Lá bảy mươi hai phẩy hai phần trăm Xin chào.' },
      { sceneId: 'data', text: 'Ba lớp.' },
    ]);
  });

  test('giọng thu luôn được ưu tiên: cảnh đã thu không đọc bằng giọng máy', () => {
    expect(machineRequests(s, new Set(['title'])).map((r) => r.sceneId)).toEqual(['data']);
  });

  test('chỉ có giọng tiếng Việt', () => {
    expect(machineRequests(script(s.scenes, 'en'), new Set())).toEqual([]);
    expect(canUseMachineVoice('vi-VN')).toBe(true);
    expect(canUseMachineVoice('en')).toBe(false);
  });
});

describe('addVoiceCredits', () => {
  const credits = voiceCredits(vi);

  test('ghi công đủ dữ liệu VAIS-1000, giọng gốc Hi-Fi TTS (CC BY 4.0) và giọng Piper (MIT)', () => {
    expect(credits.map((c) => c.license)).toEqual(['CC BY 4.0', 'CC BY 4.0', 'MIT']);
    expect(credits[0]?.author).toContain('VAIS-1000');
    expect(credits[1]?.author).toContain('Hi-Fi TTS');
    expect(credits.every((c) => c.source !== '' && c.licenseUrl.startsWith('https://'))).toBe(true);
  });

  test('kiểu trẻ em: ghi rõ đã nâng cao độ (CC BY yêu cầu ghi thay đổi)', () => {
    const child = voiceCredits(vi, 'child');
    expect(child[2]?.author).toContain('nâng cao độ thành kiểu trẻ em');
    expect(credits[2]?.author).not.toContain('trẻ em');
  });

  test('thêm vào sau ghi công ảnh có sẵn, đổi tiêu đề, kéo dài thời gian theo số trang', () => {
    const base = script([scene('summary', [line('Tóm lại.')]), scene('credits', [], { kind: 'credits', credits: [photo] }), scene('outro', [])]);
    const result = addVoiceCredits(base, credits, 'Ghi công');
    const added = result.scenes[1]!;
    expect(added.title).toBe('Ghi công');
    expect(added.visual).toEqual({ kind: 'credits', credits: [photo, ...credits], hasVoice: true });
    expect(added.holdSeconds).toBeGreaterThan(0);
    expect(result.scenes.map((s) => s.id)).toEqual(['summary', 'credits', 'outro']);
    // Không sửa kịch bản cũ.
    expect(base.scenes[1]!.visual).toEqual({ kind: 'credits', credits: [photo] });
  });

  test('video chưa có cảnh ghi công: tạo cảnh mới ngay trước cảnh kết', () => {
    const base = script([scene('summary', [line('Tóm lại.')]), scene('outro', [])]);
    const result = addVoiceCredits(base, credits, 'Ghi công');
    expect(result.scenes.map((s) => s.id)).toEqual(['summary', 'credits', 'outro']);
    expect(result.scenes[1]!.lines).toEqual([]);
  });

  test('không có cảnh kết thì thêm ở cuối; không có ghi công thì giữ nguyên', () => {
    const base = script([scene('summary', [line('Tóm lại.')])]);
    expect(addVoiceCredits(base, credits, 'Ghi công').scenes.at(-1)!.id).toBe('credits');
    expect(addVoiceCredits(base, [], 'Ghi công')).toBe(base);
  });
});
