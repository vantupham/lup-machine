import i18n from '@/i18n';
import type { ImageCredit } from '@/storage/db';
import type { LectureScene, LectureScript } from '../lecture-script';
import { addVoiceCredits, canUseMachineVoice, machineRequests, voiceCredits, withDialogue } from './machine-voice';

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
      { sceneId: 'title', segments: [{ text: 'Lá bảy mươi hai phẩy hai phần trăm Xin chào.' }] },
      { sceneId: 'data', segments: [{ text: 'Ba lớp.' }] },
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

describe('withDialogue: hỏi–đáp', () => {
  const s = script([scene('title', [line('Xin chào.')]), scene('data', [line('Ba lớp.'), line('Mỗi lớp 30 ảnh.')]), scene('cam', [line('Chỗ đỏ.')]), scene('outro', [])]);

  test('mỗi cảnh chính mở đầu bằng câu hỏi của bạn nhỏ; mở đầu và cảnh kết không có', () => {
    const d = withDialogue(s, new Set(), vi);
    expect(d.scenes[1]!.lines[0]).toEqual({ display: 'Máy học bằng gì vậy ạ?', spoken: 'Máy học bằng gì vậy ạ?', speaker: 'child' });
    expect(d.scenes[2]!.lines[0]!.display).toBe('Sao máy lại đoán sai vậy ạ?');
    expect(d.scenes[0]!.lines).toEqual(s.scenes[0]!.lines);
    expect(d.scenes[3]!.lines).toEqual([]);
    // Không sửa kịch bản cũ.
    expect(s.scenes[1]!.lines).toHaveLength(2);
  });

  test('cảnh đã có giọng thu giữ nguyên lời (bản thu khớp lời cũ); tiếng Anh vẫn hỏi–đáp nhưng giọng máy không đọc', () => {
    expect(withDialogue(s, new Set(['data']), vi).scenes[1]!.lines).toEqual(s.scenes[1]!.lines);
    expect(withDialogue({ ...s, language: 'en' }, new Set(), vi)).toEqual({ ...s, language: 'en' });
  });

  test('giọng máy đọc theo từng người nói: câu hỏi (trẻ em) rồi lời giảng gộp liền', () => {
    const [data] = machineRequests(withDialogue(s, new Set(), vi), new Set(['title', 'cam']));
    expect(data).toEqual({ sceneId: 'data', segments: [{ text: 'Máy học bằng gì vậy ạ?', speaker: 'child' }, { text: 'Ba lớp. Mỗi lớp 30 ảnh.' }] });
  });
});

describe('addVoiceCredits', () => {
  const credits = voiceCredits(vi);

  test('ghi công giọng Piper VPBank (MIT) và hai mô hình đã tạo dữ liệu học của nó: OmniVoice, VoxCPM2 (Apache-2.0)', () => {
    expect(credits.map((c) => c.license)).toEqual(['MIT', 'Apache-2.0', 'Apache-2.0']);
    expect(credits[0]?.author).toContain('VPBank');
    expect(credits[0]?.source).toBe('huggingface.co/CakeByVPBank/piper-pgl-v4-vi_VN-version39_epoch39');
    expect(credits[1]?.author).toContain('OmniVoice');
    expect(credits[2]?.author).toContain('VoxCPM2');
    expect(credits.every((c) => c.source !== '' && c.licenseUrl.startsWith('https://'))).toBe(true);
  });

  test('kiểu trẻ em: ghi rõ đã nâng cao độ (ghi rõ thay đổi so với bản gốc)', () => {
    const child = voiceCredits(vi, 'child');
    expect(child[0]?.author).toContain('nâng cao độ thành kiểu trẻ em');
    expect(credits[0]?.author).not.toContain('trẻ em');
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
