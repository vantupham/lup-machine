import i18n from '@/i18n';
import type { ScoredItem } from '@/core/ml/findings';
import { buildImageLecture, pickThumbs, type ImageLectureInput, type LectureRun } from './build-image-script';
import { summarizeFeatures } from '@/core/lecture/feature-summary';
import type { LectureScript } from './lecture-script';
import { phonemizeVi } from '@/core/tts/vi-g2p';
import { isSpelledOut } from '@/core/tts/vi-respell';

const vi = i18n.getFixedT('vi');

/** Vector giả có cấu trúc: mỗi lớp nổi ở một nhóm chiều riêng (ảnh cùng lớp giống nhau hơn). */
const ITEMS = [0, 1, 2].flatMap((c) =>
  Array.from({ length: 5 }, (_, i) => {
    const v = new Float32Array(12);
    for (let j = 0; j < 4; j++) v[c * 4 + j] = 1 + 0.1 * ((i + j) % 3);
    v[(c * 4 + 5) % 12] = 0.2 * i;
    return { id: `c${c}-${i}`, label: c, vector: v };
  }),
);
const VECTORS = new Map(ITEMS.map((item) => [item.id, item.vector]));
const en = i18n.getFixedT('en');

function metrics(epochs: number, finalTrain: number, finalTest: number | null) {
  return Array.from({ length: epochs }, (_, i) => ({
    epoch: i + 1,
    trainLoss: 1.1 - (i / (epochs - 1)) * 0.8,
    trainAccuracy: i === epochs - 1 ? finalTrain : 0.4,
    testLoss: finalTest === null ? null : 0.9,
    testAccuracy: i === epochs - 1 ? finalTest : 0.3,
  }));
}

function run(number: number, finalTest: number | null, extra: Partial<LectureRun> = {}): LectureRun {
  return {
    number,
    options: { epochs: 50, learningRate: 0.001, batchSize: 16, seed: 1 },
    classNames: ['Lá khỏe', 'Gỉ sắt', 'Đốm góc'],
    counts: { train: 72, test: 18 },
    metrics: metrics(50, 0.95, finalTest),
    ...extra,
  };
}

/** 18 ảnh Kiểm tra: 13 đúng, Gỉ sắt bị nhầm 3 ảnh sang Đốm góc (1 ảnh rất chắc chắn). */
function items(): ScoredItem[] {
  const out: ScoredItem[] = [];
  const push = (actual: number, predicted: number, confidence = 0.6) => out.push({ id: `i${out.length}`, actual, predicted, confidence });
  for (let i = 0; i < 6; i++) push(0, 0);
  for (let i = 0; i < 3; i++) push(1, 1);
  push(1, 2, 0.91);
  push(1, 2);
  push(1, 2);
  for (let i = 0; i < 4; i++) push(2, 2);
  push(2, 0);
  push(2, 1);
  return out;
}

function baseInput(overrides: Partial<ImageLectureInput> = {}): ImageLectureInput {
  return {
    projectName: 'Bác sĩ lá đậu',
    classNames: ['Lá khỏe', 'Gỉ sắt', 'Đốm góc'],
    counts: [
      { train: 24, test: 6 },
      { train: 24, test: 6 },
      { train: 24, test: 6 },
    ],
    images: [0, 1, 2].flatMap((c) =>
      Array.from({ length: 5 }, (_, i) => ({
        id: `c${c}-${i}`,
        classIndex: c,
        split: i < 4 ? ('train' as const) : ('test' as const),
        credit: c === 0 ? { author: 'Tác giả A', source: 'https://example.org/a', license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/' } : null,
      })),
    ),
    runs: [run(1, 0.611), run(2, 0.722, { guess: { testAccuracy: 0.8 }, conclusion: 'Em nghĩ cần thêm ảnh gỉ sắt.' })],
    evaluation: { items: items() },
    dataChecks: {
      sameSplitPairs: 0,
      leakPairs: 2,
      pairs: [
        { a: 'c0-4', b: 'c0-3', isLeak: true, diff: 4 },
        { a: 'c1-4', b: 'c1-2', isLeak: true, diff: 9 },
      ],
      borders: [0, 1, 2].flatMap((label) => [40, 60, 80, 100].map((b) => ({ label, border: b + label * 5 }))),
      background: { a: 0, b: 2, accuracy: 0.625, cut: 70, isShortcut: false },
    },
    vectors: VECTORS,
    featureSummary: summarizeFeatures(ITEMS),
    learningStep: { imageId: 'c1-2', label: 1, before: [0.3, 0.4, 0.3], after: [0.28, 0.45, 0.27], lossBefore: 0.916, lossAfter: 0.799, batchSize: 16 },
    prototypes: [
      ['c0-3', 'c0-1'],
      ['c1-0', 'c1-2'],
      ['c2-2', 'c2-0'],
    ],
    cam: { imageId: 'i9', actual: 1, predicted: 2, confidence: 0.91, map: Array.from({ length: 49 }, (_, i) => i - 20), side: 7 },
    newImage: { imageId: 'c0-4', actual: 0, probabilities: [0.86, 0.09, 0.05] },
    oddImage: { gray: 128, probabilities: [0.12, 0.7, 0.18] },
    notes: [
      { step: 'data', text: 'Em chụp thêm 10 ảnh lá khỏe.' },
      { step: 'evaluate', text: 'Gỉ sắt hay bị nhầm.' },
      { step: 'use', text: '   ' },
    ],
    modelCard: null,
    level: 'explore',
    includeStudentWriting: false,
    ...overrides,
  };
}

const allText = (script: LectureScript) => script.scenes.flatMap((s) => [s.title, ...s.lines.flatMap((l) => [l.display, l.spoken])]).join('\n');
const sceneIds = (script: LectureScript) => script.scenes.map((s) => s.id);
const lines = (script: LectureScript, id: string) => script.scenes.find((s) => s.id === id)?.lines ?? [];

describe('buildImageLecture', () => {
  test('chưa huấn luyện lần nào thì không dựng được bài giảng', () => {
    expect(buildImageLecture(vi, 'vi', baseInput({ runs: [] }))).toBeNull();
  });

  test('đủ các cảnh theo thứ tự khi có dữ liệu cho từng cảnh', () => {
    const script = buildImageLecture(vi, 'vi', baseInput());
    expect(sceneIds(script!)).toEqual(['cover', 'title', 'data', 'pixels', 'quality', 'data-check', 'backgrounds', 'network', 'features', 'embedding', 'training', 'prototypes', 'experiments', 'evaluation', 'mistakes', 'cam', 'new-image', 'odd-image', 'limits', 'summary', 'credits', 'outro']);
  });

  test('bỏ cảnh Kiểm tra dữ liệu khi chưa soi, bỏ cảnh Thí nghiệm khi mới chạy một lần, bỏ Đánh giá khi không có dự đoán', () => {
    const script = buildImageLecture(vi, 'vi', baseInput({ dataChecks: null, runs: [run(1, 0.722)], evaluation: null, vectors: new Map(), featureSummary: null, learningStep: null, prototypes: null, cam: null, newImage: null, oddImage: null }));
    expect(sceneIds(script!)).toEqual(['cover', 'title', 'data', 'pixels', 'quality', 'network', 'training', 'limits', 'summary', 'credits', 'outro']);
  });

  test('không còn biến {{...}} chưa điền, ở cả hai ngôn ngữ và hai mức', () => {
    for (const [t, lang] of [
      [vi, 'vi'],
      [en, 'en'],
    ] as const) {
      for (const level of ['explore', 'expert'] as const) {
        const text = allText(buildImageLecture(t, lang, baseInput({ level }))!);
        expect(text).not.toMatch(/\{\{|\}\}|lecture\./);
      }
    }
  });

  test('phụ đề giữ chữ số, lời đọc tiếng Việt viết số bằng chữ', () => {
    // Kiểm logic số liệu bằng câu gốc (mức Chuyên gia); câu dễ hiểu mức Khám phá có kiểm thử riêng.
    const training = lines(buildImageLecture(vi, 'vi', baseInput({ level: 'expert' }))!, 'training');
    const accuracy = training.find((l) => l.display.includes('72,2%'));
    expect(accuracy?.spoken).toContain('bảy mươi hai phẩy hai phần trăm');
    expect(accuracy?.spoken).not.toMatch(/\d/);
  });

  test('mọi lời đọc tiếng Việt không còn chữ số', () => {
    const script = buildImageLecture(vi, 'vi', baseInput({ level: 'expert' }))!;
    const withDigits = script.scenes.flatMap((s) => s.lines.map((l) => l.spoken)).filter((s) => /\d/.test(s));
    expect(withDigits).toEqual([]);
  });

  test('giọng máy đọc được mọi lời giảng tiếng Việt: không từ nào phải đánh vần từng chữ', () => {
    const script = buildImageLecture(vi, 'vi', baseInput({ level: 'expert' }))!;
    const spoken = script.scenes.flatMap((s) => s.lines.map((l) => l.spoken)).join(' ');
    // Một chữ cái đứng riêng ("V" trong "MobileNet V hai") là cố ý đánh vần.
    const words = Array.from(spoken.matchAll(/[\p{L}\p{N}]+/gu), ([w]) => w).filter((w) => w.length > 1);
    const spelled = words.filter((w) => isSpelledOut(w));
    expect(spelled).toEqual([]);
    expect(phonemizeVi(spoken).length).toBeGreaterThan(10);
  });

  describe('Khám phá: lời giảng dễ hiểu cho học sinh', () => {
    /** Thuật ngữ chưa giải thích không được xuất hiện ở mức Khám phá (Chuyên gia vẫn dùng). */
    const JARGON = {
      vi: ['trọng số', 'softmax', 'vector', 'epoch', 'tham số', 'tầng', 'cosine', 'PCA', 'kích hoạt', 'sai số', 'đặc trưng', 'độ tin', 'lô '],
      en: ['weight', 'softmax', 'vector', 'epoch', 'parameter', 'layer', 'cosine', 'PCA', 'activation', 'loss', 'feature', 'confidence', 'batch'],
    } as const;
    const MAX_WORDS_PER_SENTENCE = 25;
    // Nhiều tình huống dự án để đi qua mọi nhánh câu: đủ ảnh, thiếu ảnh kiểm tra, mất cân bằng, đoán sai ảnh mới.
    const scenarios = (): ImageLectureInput[] => [
      baseInput(),
      baseInput({ counts: [{ train: 51, test: 5 }, { train: 5, test: 0 }, { train: 24, test: 6 }] }),
      baseInput({ newImage: { imageId: 'c1-4', actual: 1, probabilities: [0.6, 0.3, 0.1] } }),
      baseInput({ evaluation: null }),
    ];
    const spokenLines = (t: typeof vi, lang: 'vi' | 'en') =>
      scenarios().flatMap((input) => buildImageLecture(t, lang, input)!.scenes.flatMap((s) => s.lines.map((l) => ({ scene: s.id, text: l.spoken }))));

    test.each([
      ['vi', vi],
      ['en', en],
    ] as const)('%s: không có thuật ngữ chưa giải thích, mỗi câu tối đa 25 từ', (lang, t) => {
      const lines = spokenLines(t, lang);
      expect(lines.length).toBeGreaterThan(40);
      const jargon = lines.filter((l) => JARGON[lang].some((term) => l.text.toLowerCase().includes(term.toLowerCase())));
      expect(jargon).toEqual([]);
      const long = lines.flatMap((l) => l.text.split(/[.!?](?:\s|$)/).filter((sentence) => sentence.trim().split(/\s+/).length > MAX_WORDS_PER_SENTENCE));
      expect(long).toEqual([]);
    });

    test('ví dụ gần gũi: đi học / kiểm tra, tranh xếp hạt, bút dạ quang, "học vẹt"', () => {
      const text = buildImageLecture(vi, 'vi', baseInput())!.scenes.flatMap((s) => s.lines.map((l) => l.display)).join(' ');
      for (const example of ['Giống như đi học', 'tranh xếp hạt', 'bút dạ quang', 'học vẹt', 'đoán bừa']) expect(text).toContain(example);
    });

    test('lời đọc làm tròn phần trăm cho dễ nghe, phụ đề giữ số chính xác', () => {
      const training = lines(buildImageLecture(vi, 'vi', baseInput())!, 'training');
      const accuracy = training.find((l) => l.display.includes('72,2%'))!;
      expect(accuracy.spoken).toContain('bảy mươi hai phần trăm');
      expect(accuracy.spoken).not.toContain('phẩy hai phần trăm');
    });

    test('bản đồ các ảnh: nói kiểu "khoảng n trên 10" hoặc "gần như ảnh nào cũng" thay cho phần trăm', () => {
      const embedding = lines(buildImageLecture(vi, 'vi', baseInput())!, 'embedding').map((l) => l.display).join(' ');
      // Dữ liệu mẫu: mọi ảnh đều có ảnh gần nhất cùng lớp → không nói "cứ 10 ảnh thì khoảng 10 ảnh".
      expect(embedding).toContain('Gần như ảnh nào cũng có "hàng xóm" gần nhất cùng loại');
      expect(embedding).not.toMatch(/khoảng 10 ảnh/);
    });

    test('Chuyên gia giữ thuật ngữ và số chính xác', () => {
      const expert = buildImageLecture(vi, 'vi', baseInput({ level: 'expert' }))!;
      const text = expert.scenes.flatMap((s) => s.lines.map((l) => l.spoken)).join(' ');
      expect(text).toContain('trọng số');
      expect(text).toContain('bảy mươi hai phẩy hai phần trăm');
    });
  });

  test('cảnh mở đầu có một ảnh thật mỗi lớp (đưa vào danh sách ảnh để làm mờ mặt và ghi công)', () => {
    const script = buildImageLecture(vi, 'vi', baseInput())!;
    const title = script.scenes.find((s) => s.id === 'title')!;
    if (title.visual.kind !== 'title') throw new Error('sai loại cảnh');
    expect(title.visual.imageIds).toEqual(['c0-0', 'c1-0', 'c2-0']);
    // Nhiều lớp: tối đa 4 ảnh (vừa một hàng trên khổ dọc).
    const many = buildImageLecture(vi, 'vi', baseInput({ classNames: ['A', 'B', 'C', 'D', 'E', 'F'], images: ['A', 'B', 'C', 'D', 'E', 'F'].map((_, i) => ({ id: `m${i}`, classIndex: i, split: 'train' as const, credit: null })) }))!;
    const manyTitle = many.scenes.find((s) => s.id === 'title')!.visual;
    expect(manyTitle.kind === 'title' ? manyTitle.imageIds : null).toEqual(['m0', 'm1', 'm2', 'm3']);
    expect(script.images.map((r) => r.id)).toEqual(expect.arrayContaining(['c0-0', 'c1-0', 'c2-0']));
  });

  test('bìa đầu video: tên dự án, các lớp, ảnh thật mỗi lớp; không lời, hiện 2,5 giây', () => {
    const script = buildImageLecture(vi, 'vi', baseInput())!;
    const cover = script.scenes[0]!;
    expect(cover).toMatchObject({ id: 'cover', lines: [], holdSeconds: 2.5, visual: { kind: 'cover', projectName: 'Bác sĩ lá đậu', imageIds: ['c0-0', 'c1-0', 'c2-0'] } });
  });

  test('tiếng Anh: lời đọc trùng phụ đề', () => {
    const script = buildImageLecture(en, 'en', baseInput())!;
    for (const scene of script.scenes) for (const line of scene.lines) expect(line.spoken).toBe(line.display);
  });

  test('số liệu dữ liệu lấy đúng từ dự án', () => {
    // Kiểm logic số liệu bằng câu gốc (mức Chuyên gia); câu dễ hiểu mức Khám phá có kiểm thử riêng.
    const data = lines(buildImageLecture(vi, 'vi', baseInput({ level: 'expert' }))!, 'data').map((l) => l.display);
    expect(data[0]).toContain('90 ảnh');
    expect(data[0]).toContain('72');
    expect(data[0]).toContain('18');
  });

  test('cảnh Đánh giá nêu lớp hay bị nhầm và số ảnh đúng', () => {
    const evaluation = lines(buildImageLecture(vi, 'vi', baseInput())!, 'evaluation').map((l) => l.display).join(' ');
    expect(evaluation).toContain('13');
    expect(evaluation).toContain('Gỉ sắt');
    expect(evaluation).toContain('Đốm góc');
  });

  test('báo rò rỉ dữ liệu khi có cặp ảnh Kiểm tra gần trùng ảnh Huấn luyện', () => {
    const check = lines(buildImageLecture(vi, 'vi', baseInput())!, 'data-check').map((l) => l.display).join(' ');
    expect(check).toContain('2 cặp');
  });

  test('báo chênh lệch lớn giữa Huấn luyện và Kiểm tra', () => {
    const training = lines(buildImageLecture(vi, 'vi', baseInput())!, 'training').map((l) => l.display).join(' ');
    expect(training).toContain('22,8');
  });

  test('mặc định không đưa chữ học sinh viết (kết luận, thẻ mô hình) vào video', () => {
    const modelCard = { authors: 'Nhóm 3', purpose: '', data: '', performance: '', limitations: 'Ảnh chụp tối dễ sai.', misuse: '' };
    const hidden = allText(buildImageLecture(vi, 'vi', baseInput({ modelCard }))!);
    expect(hidden).not.toContain('Em nghĩ');
    expect(hidden).not.toContain('Ảnh chụp tối');
    expect(hidden).not.toContain('Nhóm 3');

    const shown = allText(buildImageLecture(vi, 'vi', baseInput({ modelCard, includeStudentWriting: true }))!);
    expect(shown).toContain('Em nghĩ cần thêm ảnh gỉ sắt.');
    expect(shown).toContain('Ảnh chụp tối dễ sai.');
  });

  test('mức Chuyên gia có thêm số tầng và số tham số của mạng', () => {
    const explore = lines(buildImageLecture(vi, 'vi', baseInput())!, 'network').length;
    const expert = lines(buildImageLecture(vi, 'vi', baseInput({ level: 'expert' }))!, 'network');
    expect(expert.length).toBeGreaterThan(explore);
    expect(expert.map((l) => l.display).join(' ')).toContain('155');
  });

  test('cảnh Tóm lại luôn có nội dung: điểm, cặp lớp hay nhầm, kể cả khi không có ảnh Kiểm tra', () => {
    const withTest = buildImageLecture(vi, 'vi', baseInput())!.scenes.find((s) => s.id === 'summary')!;
    expect(withTest.visual).toEqual({ kind: 'summary', score: { split: 'test', accuracy: 0.722 }, confusion: { actual: 'Gỉ sắt', predicted: 'Đốm góc' } });

    const noTest = buildImageLecture(vi, 'vi', baseInput({ runs: [run(1, null)], evaluation: null }))!.scenes.find((s) => s.id === 'summary')!;
    expect(noTest.visual).toEqual({ kind: 'summary', score: { split: 'train', accuracy: 0.95 }, confusion: null });
    expect(noTest.lines.map((l) => l.display).join(' ')).toContain('95%');
  });

  test('cảnh kết không có lời đọc (không cần thu giọng), đứng cuối video', () => {
    const script = buildImageLecture(vi, 'vi', baseInput())!;
    const outro = script.scenes.at(-1)!;
    expect(outro).toMatchObject({ id: 'outro', lines: [], visual: { kind: 'outro' } });
  });

  test('mỗi cảnh gắn đúng bước của Studio, đi theo thứ tự 1 → 6', () => {
    const script = buildImageLecture(vi, 'vi', baseInput())!;
    expect(script.scenes.map((s) => [s.id, s.step])).toEqual([
      ['cover', null],
      ['title', null],
      ['data', 1],
      ['pixels', 1],
      ['quality', 2],
      ['data-check', 2],
      ['backgrounds', 2],
      ['network', 3],
      ['features', 3],
      ['embedding', 3],
      ['training', 4],
      ['prototypes', 4],
      ['experiments', 4],
      ['evaluation', 5],
      ['mistakes', 5],
      ['cam', 5],
      ['new-image', 6],
      ['odd-image', 6],
      ['limits', 6],
      ['summary', null],
      ['credits', null],
      ['outro', null],
    ]);
    const steps = script.scenes.flatMap((s) => (s.step === null ? [] : [s.step]));
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
  });

  test('ảnh minh họa: 3 ảnh Huấn luyện đầu tiên mỗi lớp, cố định theo thứ tự trong Studio', () => {
    const script = buildImageLecture(vi, 'vi', baseInput())!;
    const data = script.scenes.find((s) => s.id === 'data')!.visual;
    expect(data.kind === 'data' && data.thumbs).toEqual([
      ['c0-0', 'c0-1', 'c0-2'],
      ['c1-0', 'c1-1', 'c1-2'],
      ['c2-0', 'c2-1', 'c2-2'],
    ]);
    const pixels = script.scenes.find((s) => s.id === 'pixels')!.visual;
    expect(pixels).toMatchObject({ kind: 'pixels', imageId: 'c0-0', side: 224, patch: { x: 110, y: 110, size: 4 } });
    expect(pickThumbs([{ id: 't', classIndex: 0, split: 'test', credit: null }, { id: 'h', classIndex: 0, split: 'train', credit: null }], 2)).toEqual([['h', 't'], []]);
  });

  test('ghi công: chỉ ảnh có giấy phép đã dùng, mỗi tác giả một lần; không có thì bỏ cảnh', () => {
    const script = buildImageLecture(vi, 'vi', baseInput())!;
    expect(script.images.map((r) => r.id)).toContain('c0-0');
    const credits = script.scenes.find((s) => s.id === 'credits')!;
    expect(credits.lines).toEqual([]);
    expect(credits.visual).toEqual({ kind: 'credits', credits: [expect.objectContaining({ author: 'Tác giả A', license: 'CC BY 2.0' })] });
    expect(credits.holdSeconds).toBeGreaterThan(3);
    const own = buildImageLecture(vi, 'vi', baseInput({ images: baseInput().images.map((img) => ({ ...img, credit: null })) }))!;
    expect(sceneIds(own)).not.toContain('credits');
  });

  test('cảnh Ảnh là một bảng số: lời đọc không có chữ số, có phép nhân đọc thành chữ', () => {
    const lines = buildImageLecture(vi, 'vi', baseInput({ level: 'expert' }))!.scenes.find((s) => s.id === 'pixels')!.lines;
    expect(lines.map((l) => l.display).join(' ')).toContain('224 × 224');
    expect(lines.map((l) => l.display).join(' ')).toContain('150.528');
    expect(lines[0]!.spoken).toContain('hai trăm hai mươi tư nhân hai trăm hai mươi tư');
    expect(lines).toHaveLength(3);
  });

  test('Soát dữ liệu: đúng ngưỡng của trợ lý trong Studio; chưa đạt thì đọc lý do', () => {
    // Kiểm logic số liệu bằng câu gốc (mức Chuyên gia); câu dễ hiểu mức Khám phá có kiểm thử riêng.
    const ok = buildImageLecture(vi, 'vi', baseInput({ level: 'expert' }))!.scenes.find((s) => s.id === 'quality')!;
    // Mỗi lớp 24 ảnh huấn luyện, 6 ảnh kiểm tra: cả bốn quy tắc đều đạt.
    expect(ok.visual).toMatchObject({ kind: 'quality', rows: [{ ok: true }, { ok: true }, { ok: true }, { ok: true }] });
    expect(ok.lines.map((l) => l.display)).toContain('Cả bốn điều đều đạt.');
    if (ok.visual.kind !== 'quality') throw new Error('sai loại cảnh');
    expect(ok.visual.rows.map((r) => r.text)).toEqual([
      'Dự án có 3 lớp, cần ít nhất 2 lớp.',
      'Lớp nào cũng có ít nhất 24 ảnh huấn luyện, nên có từ 10 ảnh.',
      'Các lớp có số ảnh huấn luyện bằng nhau, nên không chênh quá 2 lần.',
      '3/3 lớp có ảnh kiểm tra.',
    ]);
    const few = buildImageLecture(vi, 'vi', baseInput({ level: 'expert', counts: [{ train: 30, test: 6 }, { train: 6, test: 0 }, { train: 24, test: 6 }] }))!.scenes.find((s) => s.id === 'quality')!;
    const text = few.lines.map((l) => l.display).join(' ');
    expect(text).toContain('Gỉ sắt');
    expect(text).toContain('6 ảnh');
    expect(text).toContain('gấp 5 lần');
    expect(text).toContain('2/3 lớp có ảnh kiểm tra');
  });

  test('Soi kỹ: đặt cặp ảnh rò rỉ thật cạnh nhau; Độ sáng nền: giá trị từng ảnh theo lớp', () => {
    const script = buildImageLecture(vi, 'vi', baseInput({ level: 'expert' }))!;
    const check = script.scenes.find((s) => s.id === 'data-check')!;
    expect(check.visual).toMatchObject({ kind: 'data-check', pairs: [{ a: 'c0-4', b: 'c0-3', isLeak: true }, { a: 'c1-4', b: 'c1-2' }] });
    expect(check.lines.map((l) => l.display).join(' ')).toContain('16 × 16');
    expect(script.images.map((r) => r.id)).toEqual(expect.arrayContaining(['c0-4', 'c0-3', 'c1-4', 'c1-2']));
    const bg = script.scenes.find((s) => s.id === 'backgrounds')!;
    expect(bg.visual).toMatchObject({ kind: 'backgrounds', values: [[40, 60, 80, 100], [45, 65, 85, 105], [50, 70, 90, 110]] });
    expect(bg.lines.map((l) => l.display).join(' ')).toContain('chưa đủ thành lối tắt');
  });

  test('Vector đặc trưng: ba ảnh thật, độ giống cosine đo được; cùng lớp giống hơn khác lớp', () => {
    const script = buildImageLecture(vi, 'vi', baseInput({ level: 'expert' }))!;
    const visual = script.scenes.find((s) => s.id === 'features')!.visual;
    if (visual.kind !== 'features') throw new Error('sai loại cảnh');
    expect(visual.items.map((i) => i.imageId)).toEqual(['c0-0', 'c0-1', 'c1-0']);
    expect(visual.items[0]!.values).toHaveLength(12);
    expect(visual.sameClass).toBeGreaterThan(visual.otherClass);
    const text = script.scenes.find((s) => s.id === 'features')!.lines.map((l) => l.display).join(' ');
    expect(text).toContain('chỉ giống');
    expect(text).toContain('cosine');
  });

  test('Bản đồ các ảnh: mọi ảnh có vector, 3 ảnh minh họa; tỉ lệ ảnh giống nhất cùng lớp', () => {
    const script = buildImageLecture(vi, 'vi', baseInput({ level: 'expert' }))!;
    const scene = script.scenes.find((s) => s.id === 'embedding')!;
    expect(scene.visual).toMatchObject({ kind: 'embedding', highlights: ['c0-0', 'c1-0', 'c2-0'] });
    if (scene.visual.kind === 'embedding') expect(scene.visual.points).toHaveLength(15);
    const text = scene.lines.map((l) => l.display).join(' ');
    expect(text).toContain('100% số ảnh');
    expect(text).toContain('PCA');
  });

  test('hai độ giống gần bằng nhau thì không nói "chỉ giống" (dùng câu trung tính)', () => {
    // Kiểm logic số liệu bằng câu gốc (mức Chuyên gia); câu dễ hiểu mức Khám phá có kiểm thử riêng.
    const same = Float32Array.from([1, 0.02, 0]);
    const vectors = new Map<string, ArrayLike<number>>([
      ['c0-0', Float32Array.from([1, 0, 0])],
      ['c0-1', same],
      ['c1-0', Float32Array.from([1, 0.021, 0])],
    ]);
    const text = buildImageLecture(vi, 'vi', baseInput({ level: 'expert', vectors }))!.scenes.find((s) => s.id === 'features')!.lines.map((l) => l.display).join(' ');
    expect(text).not.toContain('chỉ giống');
    expect(text).toContain('gần bằng nhau');
  });

  test('cân bằng chỉ xét lớp có ảnh; tỉ lệ vượt ngưỡng không hiện thành đúng ngưỡng', () => {
    const scene = buildImageLecture(vi, 'vi', baseInput({ counts: [{ train: 51, test: 5 }, { train: 25, test: 5 }, { train: 0, test: 0 }] }))!.scenes.find((s) => s.id === 'quality')!;
    const text = scene.lines.map((l) => l.display).join(' ');
    expect(text).toContain('gấp 2,04 lần');
  });

  test('chưa có vector (chưa trích đặc trưng) thì bỏ hai cảnh Vector và Bản đồ', () => {
    const script = buildImageLecture(vi, 'vi', baseInput({ vectors: new Map(), featureSummary: null }))!;
    expect(sceneIds(script)).not.toContain('features');
    expect(sceneIds(script)).not.toContain('embedding');
  });

  test('Một bước học chỉ có ở mức Chuyên gia, nói đúng số trước / sau', () => {
    expect(sceneIds(buildImageLecture(vi, 'vi', baseInput())!)).not.toContain('learning-step');
    const expert = buildImageLecture(vi, 'vi', baseInput({ level: 'expert' }))!;
    const step = expert.scenes.find((s) => s.id === 'learning-step')!;
    expect(step.step).toBe(4);
    const text = step.lines.map((l) => l.display).join(' ');
    expect(text).toContain('lô 16 ảnh');
    expect(text).toContain('40%');
    expect(text).toContain('0,92');
    expect(text).toContain('45%');
    expect(text).toContain('còn 0,8');
    expect(text).toContain('50 epoch');
  });

  test('sai số huấn luyện tăng thì nói "tăng", không nói "giảm"', () => {
    const rising = run(1, 0.5, { metrics: metrics(50, 0.6, 0.5).map((m, i) => ({ ...m, trainLoss: 0.5 + i * 0.01 })) });
    const text = buildImageLecture(vi, 'vi', baseInput({ level: 'expert', runs: [rising] }))!.scenes.find((s) => s.id === 'training')!.lines.map((l) => l.display).join(' ');
    expect(text).toContain('tăng từ 0,5 lên 0,99');
    expect(text).not.toContain('giảm');
  });

  test('bước học làm sai số tăng thì không nói "còn" (dùng câu theo cả lô)', () => {
    const odd = { imageId: 'c1-2', label: 1, before: [0.3, 0.4, 0.3], after: [0.4, 0.3, 0.3], lossBefore: 0.916, lossAfter: 1.204, batchSize: 16 };
    const text = buildImageLecture(vi, 'vi', baseInput({ level: 'expert', learningStep: odd }))!.scenes.find((s) => s.id === 'learning-step')!.lines.map((l) => l.display).join(' ');
    expect(text).not.toContain('sai số còn');
    expect(text).toContain('theo cả lô');
  });

  test('độ tin 99,7% không bị làm tròn thành 100%', () => {
    const cam = { imageId: 'i9', actual: 1, predicted: 2, confidence: 0.997, map: [0], side: 1 };
    const evaluation = { items: [...items().filter((i) => i.id !== 'i9'), { id: 'i9', actual: 1, predicted: 2, confidence: 0.997 }] };
    const script = buildImageLecture(vi, 'vi', baseInput({ cam, evaluation }))!;
    const text = script.scenes.find((s) => s.id === 'mistakes')!.lines.map((l) => l.display).join(' ');
    expect(text).toContain('99,7%');
    expect(text).not.toContain('100%');
  });

  test('Ảnh đoán sai: ảnh thật, máy tin nhất trước; CAM nêu lớp thật và lớp máy đoán', () => {
    // Kiểm logic số liệu bằng câu gốc (mức Chuyên gia); câu dễ hiểu mức Khám phá có kiểm thử riêng.
    const script = buildImageLecture(vi, 'vi', baseInput({ level: 'expert' }))!;
    const mistakes = script.scenes.find((s) => s.id === 'mistakes')!;
    if (mistakes.visual.kind !== 'mistakes') throw new Error('sai loại cảnh');
    expect(mistakes.visual.items[0]).toEqual({ imageId: 'i9', actual: 1, predicted: 2, confidence: 0.91 });
    expect(mistakes.visual.items).toHaveLength(4);
    expect(mistakes.lines.map((l) => l.display).join(' ')).toContain('Có 5 ảnh kiểm tra máy đoán sai.');
    const cam = script.scenes.find((s) => s.id === 'cam')!;
    const text = cam.lines.map((l) => l.display).join(' ');
    expect(text).toContain('về phía Đốm góc');
    expect(text).toContain('thật ra là Gỉ sắt');
    expect(script.images.map((r) => r.id)).toEqual(expect.arrayContaining(['i9', 'c0-3', 'c1-2']));
  });

  test('Bước 6: ảnh mới đoán đúng / sai đọc đúng; ảnh lạ nêu lớp máy vẫn chọn; Giới hạn không nhắc lại', () => {
    // Kiểm logic số liệu bằng câu gốc (mức Chuyên gia); câu dễ hiểu mức Khám phá có kiểm thử riêng.
    const script = buildImageLecture(vi, 'vi', baseInput({ level: 'expert' }))!;
    const fresh = script.scenes.find((s) => s.id === 'new-image')!;
    expect(fresh.lines.map((l) => l.display).join(' ')).toContain('Máy đoán Lá khỏe với độ tin 86%, đúng.');
    const odd = script.scenes.find((s) => s.id === 'odd-image')!;
    expect(odd.lines.map((l) => l.display).join(' ')).toContain('máy vẫn chọn Gỉ sắt với độ tin 70%');
    expect(script.scenes.find((s) => s.id === 'limits')!.lines.map((l) => l.display).join(' ')).not.toContain('chỉ biết 3 lớp này');
    const wrong = buildImageLecture(vi, 'vi', baseInput({ level: 'expert', newImage: { imageId: 'c1-4', actual: 1, probabilities: [0.6, 0.3, 0.1] } }))!;
    expect(wrong.scenes.find((s) => s.id === 'new-image')!.lines.map((l) => l.display).join(' ')).toContain('sai: ảnh này là Gỉ sắt');
    expect(script.images.map((r) => r.id)).toContain('c0-4');
  });

  test('ghi chép: mặc định không có; bật lên thì đặt ngay sau cảnh cuối của đúng bước, bỏ ghi chép rỗng', () => {
    expect(sceneIds(buildImageLecture(vi, 'vi', baseInput())!).some((id) => id.startsWith('notes-'))).toBe(false);
    const script = buildImageLecture(vi, 'vi', baseInput({ includeStudentWriting: true }))!;
    const ids = sceneIds(script);
    expect(ids.indexOf('notes-1')).toBe(ids.indexOf('pixels') + 1);
    expect(ids.indexOf('notes-5')).toBe(ids.indexOf('cam') + 1);
    expect(ids).not.toContain('notes-6');
    const note = script.scenes.find((s) => s.id === 'notes-1')!;
    expect(note.step).toBe(1);
    expect(note.lines[0]!.display).toContain('Em chụp thêm 10 ảnh lá khỏe.');
    expect(note.lines[0]!.spoken).toContain('mười ảnh');
  });

  test('tắt ô chữ học sinh viết: dự án có ghi chép cũng không có chữ nào của ghi chép trong video', () => {
    const text = allText(buildImageLecture(vi, 'vi', baseInput({ includeStudentWriting: false }))!);
    expect(text).not.toContain('Em chụp thêm');
    expect(text).not.toContain('Gỉ sắt hay bị nhầm.');
  });

  test('ghi chép có chuỗi giống lệnh dịch $t(...) vẫn giữ nguyên chữ (i18next không lồng dịch trong biến)', () => {
    const notes = [{ step: 'data', text: 'Thử $t(lecture.image.title.goal) xem.' }];
    const note = buildImageLecture(vi, 'vi', baseInput({ includeStudentWriting: true, notes }))!.scenes.find((s) => s.id === 'notes-1')!;
    expect(note.lines[0]!.display).toContain('Thử $t(lecture.image.title.goal) xem.');
  });

  test('cảnh mang theo số liệu để dựng hình', () => {
    const script = buildImageLecture(vi, 'vi', baseInput())!;
    const training = script.scenes.find((s) => s.id === 'training');
    expect(training?.visual.kind).toBe('training');
    if (training?.visual.kind === 'training') expect(training.visual.metrics).toHaveLength(50);
    const evaluation = script.scenes.find((s) => s.id === 'evaluation');
    if (evaluation?.visual.kind === 'evaluation') expect(evaluation.visual.matrix[1]).toEqual([0, 3, 3]);
  });
});
