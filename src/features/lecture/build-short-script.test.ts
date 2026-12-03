import i18n from '@/i18n';
import type { LectureScene, LectureScript, SceneVisual } from './lecture-script';
import { buildShortLecture } from './build-short-script';
import { buildTimeline } from './script-timeline';

const vi = i18n.getFixedT('vi');
const en = i18n.getFixedT('en');

const at = (id: string, visual: SceneVisual): LectureScene => ({ id, title: id, step: null, lines: [{ display: 'x', spoken: 'x' }], visual }) as unknown as LectureScene;
const metrics = (train: number, test: number | null) => [{ epoch: 1, trainLoss: 1, trainAccuracy: train, testLoss: 1, testAccuracy: test }];
const NAMES = ['Lá khỏe', 'Gỉ sắt', 'Đốm góc'];

function full(overrides: Partial<Record<SceneVisual['kind'], SceneVisual | null>> = {}): LectureScript {
  const visuals: SceneVisual[] = [
    { kind: 'title', projectName: 'Bác sĩ lá đậu', classNames: NAMES, imageIds: ['a', 'b'] },
    { kind: 'data', classes: NAMES.map((name) => ({ name, train: 24, test: 6 })), thumbs: [['a'], ['b'], ['c']] },
    { kind: 'pixels', imageId: 'a', side: 224, patch: { x: 0, y: 0, size: 4 } },
    { kind: 'training', metrics: metrics(0.95, 0.722), epochs: 50 },
    { kind: 'mistakes', classNames: NAMES, items: [{ imageId: 'm', actual: 1, predicted: 2, confidence: 0.91 }] },
    { kind: 'cam', imageId: 'm', classNames: NAMES, actual: 1, predicted: 2, confidence: 0.91, map: [], side: 7 },
    { kind: 'odd-image', classNames: NAMES, gray: 128, probabilities: [0.1, 0.7, 0.2] },
    { kind: 'outro' },
  ];
  const scenes = visuals.map((v) => (v.kind in overrides ? overrides[v.kind] : v)).filter((v): v is SceneVisual => Boolean(v)).map((v) => at(v.kind, v));
  const images = ['a', 'b', 'c', 'm', 'z'].map((id) => ({ id, credit: null }));
  return { language: 'vi', level: 'explore', scenes, images };
}

describe('buildShortLecture', () => {
  test('7 khoảnh khắc theo thứ tự: câu hỏi → học → máy thấy gì → điểm → nhìn nhầm → đánh lừa → mời tự thử', () => {
    const short = buildShortLecture(full(), vi, 'vi')!;
    expect(short.format).toBe('short');
    expect(short.scenes.map((s) => s.visual.kind)).toEqual(['title', 'data', 'pixels', 'training', 'cam', 'odd-image', 'outro']);
    // Cảnh kết có phụ đề karaoke: link + mã QR đặt trên vùng phụ đề (không bị che).
    expect(short.scenes.at(-1)!.visual).toEqual({ kind: 'outro', captionSafe: true });
    // (Kịch bản thử không có bìa; kịch bản thật có bìa đầu: xem test riêng.)
    const text = short.scenes.map((s) => s.lines.map((l) => l.display).join(' '));
    expect(text[0]).toBe('Máy tính có tự phân biệt được Lá khỏe, Gỉ sắt và Đốm góc không? Cùng xem nhé.');
    expect(text[1]).toBe('Các bạn cho máy học 72 ảnh, rồi giữ lại 18 ảnh để kiểm tra.');
    expect(text[2]).toContain('tranh xếp hạt');
    expect(text[3]).toBe('Ảnh đã học, máy đúng 95%. Ảnh mới, máy chỉ đúng 72,2%. Máy hơi "học vẹt" rồi.');
    expect(text[4]).toContain('Ảnh Gỉ sắt này bị đoán là Đốm góc');
    expect(text[5]).toContain('máy vẫn đoán là Gỉ sắt');
    expect(text[6]).toContain('Tự thử tại LUP Machine');
  });

  test('lời đọc làm tròn số cho dễ nghe; mọi cảnh đều có lời (cả cảnh mời tự thử)', () => {
    const short = buildShortLecture(full(), vi, 'vi')!;
    expect(short.scenes[3]!.lines[0]!.spoken).toContain('bảy mươi hai phần trăm');
    expect(short.scenes.every((s) => s.lines.length > 0)).toBe(true);
  });

  test('dưới 1 phút (ước lượng theo tốc độ đọc)', () => {
    const duration = buildTimeline(buildShortLecture(full(), vi, 'vi')!, '9:16').duration;
    expect(duration).toBeGreaterThan(25);
    expect(duration).toBeLessThan(70);
  });

  test('chỉ giữ ảnh các cảnh bản ngắn dùng (để làm mờ mặt và ghi công đúng)', () => {
    expect(buildShortLecture(full(), vi, 'vi')!.images.map((r) => r.id).sort()).toEqual(['a', 'b', 'c', 'm']);
  });

  test('thiếu dữ liệu thì bỏ cảnh: chưa có ảnh kiểm tra, máy không nhầm, chưa đo ảnh xám', () => {
    const short = buildShortLecture(
      full({
        training: { kind: 'training', metrics: metrics(0.9, null), epochs: 10 },
        cam: { kind: 'cam', imageId: 'm', classNames: NAMES, actual: 1, predicted: 1, confidence: 0.9, map: [], side: 7 },
        mistakes: null,
        'odd-image': null,
      }),
      vi,
      'vi',
    )!;
    expect(short.scenes.map((s) => s.visual.kind)).toEqual(['title', 'data', 'pixels', 'training', 'outro']);
    expect(short.scenes[3]!.lines.map((l) => l.display)).toEqual(['Ảnh đã học, máy đúng 90%.']);
  });

  test('không có bản đồ CAM của ảnh sai thì dùng ảnh đoán sai; điểm sát nhau thì không nói "học vẹt"', () => {
    const short = buildShortLecture(full({ cam: null, training: { kind: 'training', metrics: metrics(0.8, 0.75), epochs: 10 } }), vi, 'vi')!;
    expect(short.scenes.find((s) => s.visual.kind === 'mistakes')!.lines[0]!.display).toBe('Ảnh Gỉ sắt này bị máy đoán nhầm là Đốm góc.');
    expect(short.scenes.find((s) => s.visual.kind === 'training')!.lines.map((l) => l.display).join(' ')).not.toContain('học vẹt');
  });

  test('kịch bản có bìa đầu thì bản ngắn giữ bìa ở đầu', () => {
    const withCover: LectureScript = { ...full(), scenes: [at('cover', { kind: 'cover', projectName: 'P', classNames: NAMES, imageIds: [] }), ...full().scenes] };
    const short = buildShortLecture(withCover, vi, 'vi')!;
    expect(short.scenes[0]!.visual.kind).toBe('cover');
    expect(short.scenes[1]!.visual.kind).toBe('title');
  });

  test('tiếng Anh; chưa có kịch bản thì null', () => {
    const short = buildShortLecture({ ...full(), language: 'en' }, en, 'en')!;
    expect(short.scenes[6]!.lines[0]!.display).toContain('Try it yourself at LUP Machine');
    expect(buildShortLecture(null, vi, 'vi')).toBeNull();
    // Kịch bản không có cảnh nào dùng được cho bản ngắn: không dựng video rỗng.
    expect(buildShortLecture({ ...full(), scenes: [] }, vi, 'vi')).toBeNull();
  });
});
