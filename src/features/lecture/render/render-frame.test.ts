import i18n from '@/i18n';
import type { ScoredItem } from '@/core/ml/findings';
import { buildImageLecture, type ImageLectureInput } from '../build-image-script';
import { summarizeFeatures } from '@/core/lecture/feature-summary';
import { creditPages, type AspectRatio, type LectureScript } from '../lecture-script';
import { buildTimeline } from '../script-timeline';
import { frameLayout, FRAME_SIZES } from './frame-layout';
import { cueAt, fitKeyCardText, keyCardOf, renderFrame, sceneAt } from './render-frame';
import en from '@/i18n/en.json';
import vi from '@/i18n/vi.json';
import type { PaintEnv } from './paint-env';

/** Canvas giả: ghi lại chữ đã vẽ và kiểm tra mọi toạ độ là số hữu hạn. */
function fakeContext() {
  const texts: { text: string; x: number; y: number }[] = [];
  const badCoords: string[] = [];
  const check = (name: string, ...nums: number[]) => {
    if (nums.some((n) => !Number.isFinite(n))) badCoords.push(`${name}(${nums.join(', ')})`);
  };
  const state = { font: '10px sans-serif' };
  const ctx = {
    canvas: { width: 1280, height: 720 },
    get font() {
      return state.font;
    },
    set font(v: string) {
      state.font = v;
    },
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save() {},
    restore() {},
    translate: (x: number, y: number) => check('translate', x, y),
    rect: (x: number, y: number, w: number, h: number) => check('rect', x, y, w, h),
    clip() {},
    scale: (x: number, y: number) => check('scale', x, y),
    rotate: (a: number) => check('rotate', a),
    lineJoin: 'miter',
    strokeText: (_text: string, x: number, y: number) => check('strokeText', x, y),
    createLinearGradient: (x0: number, y0: number, x1: number, y1: number) => {
      check('createLinearGradient', x0, y0, x1, y1);
      return { addColorStop() {} };
    },
    beginPath() {},
    closePath() {},
    fill() {},
    stroke() {},
    setLineDash() {},
    fillRect: (x: number, y: number, w: number, h: number) => check('fillRect', x, y, w, h),
    strokeRect: (x: number, y: number, w: number, h: number) => check('strokeRect', x, y, w, h),
    roundRect: (x: number, y: number, w: number, h: number) => check('roundRect', x, y, w, h),
    arc: (x: number, y: number, r: number) => check('arc', x, y, r),
    moveTo: (x: number, y: number) => check('moveTo', x, y),
    lineTo: (x: number, y: number) => check('lineTo', x, y),
    drawImage: (_img: unknown, x: number, y: number, w: number, h: number) => check('drawImage', x, y, w, h),
    fillText: (text: string, x: number, y: number) => {
      check('fillText', x, y);
      texts.push({ text, x, y });
    },
    measureText: (text: string) => ({ width: text.length * (Number(/(\d+)px/.exec(state.font)?.[1]) || 10) * 0.55 }),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts, badCoords };
}

function items(): ScoredItem[] {
  return [
    { id: 'a', actual: 0, predicted: 0, confidence: 0.9 },
    { id: 'b', actual: 1, predicted: 0, confidence: 0.85 },
    { id: 'c', actual: 1, predicted: 1, confidence: 0.6 },
    { id: 'd', actual: 2, predicted: 2, confidence: 0.7 },
  ];
}

function script(): LectureScript {
  const metrics = Array.from({ length: 20 }, (_, i) => ({ epoch: i + 1, trainLoss: 1 - i * 0.04, trainAccuracy: 0.5 + i * 0.02, testLoss: 0.9, testAccuracy: 0.4 + i * 0.015 }));
  const run = (number: number) => ({ number, options: { epochs: 20, learningRate: 0.001, batchSize: 16, seed: 1 }, classNames: [], counts: { train: 9, test: 4 }, metrics });
  const input: ImageLectureInput = {
    projectName: 'Một tên dự án khá dài để thử ngắt dòng trên khung dọc',
    classNames: ['Lá khỏe', 'Gỉ sắt', 'Một tên lớp rất rất dài cần thu gọn'],
    counts: [
      { train: 3, test: 1 },
      { train: 3, test: 2 },
      { train: 3, test: 1 },
    ],
    images: [
      { id: 'a1', classIndex: 0, split: 'train', credit: { author: 'Nguyễn Văn A', source: 'https://example.org/a1', license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/' } },
      { id: 'b1', classIndex: 1, split: 'train', credit: null },
      { id: 'c1', classIndex: 2, split: 'train', credit: null },
    ],
    runs: [run(1), run(2)],
    evaluation: { items: items() },
    dataChecks: {
      sameSplitPairs: 1,
      leakPairs: 0,
      pairs: [{ a: 'a1', b: 'b1', isLeak: false, diff: 6 }],
      borders: [
        { label: 0, border: 200 },
        { label: 0, border: 210 },
        { label: 1, border: 40 },
        { label: 1, border: 60 },
        { label: 2, border: 120 },
      ],
      background: { a: 0, b: 1, accuracy: 1, cut: 130, isShortcut: true },
    },
    vectors: new Map([
      ['a1', Float32Array.from([1, 0, 0, 0.2])],
      ['b1', Float32Array.from([0, 1, 0, 0.1])],
      ['c1', Float32Array.from([0, 0, 1, 0.3])],
    ]),
    featureSummary: summarizeFeatures([
      { id: 'a1', label: 0, vector: Float32Array.from([1, 0, 0, 0.2]) },
      { id: 'b1', label: 1, vector: Float32Array.from([0, 1, 0, 0.1]) },
      { id: 'c1', label: 2, vector: Float32Array.from([0, 0, 1, 0.3]) },
    ]),
    learningStep: { imageId: 'a1', label: 0, before: [0.4, 0.3, 0.3], after: [0.5, 0.25, 0.25], lossBefore: 0.92, lossAfter: 0.69, batchSize: 16 },
    prototypes: [['a1'], ['b1'], ['c1']],
    newImage: { imageId: 'a1', actual: 0, probabilities: [0.8, 0.15, 0.05] },
    oddImage: { gray: 128, probabilities: [0.2, 0.5, 0.3] },
    notes: [{ step: 'check', text: 'Nền ảnh lá khỏe sáng hơn hẳn, cần chụp thêm nền tối.' }],
    cam: { imageId: 'b', actual: 1, predicted: 0, confidence: 0.85, map: Array.from({ length: 49 }, (_, i) => (i % 7) - 3), side: 7 },
    modelCard: null,
    level: 'expert',
    includeStudentWriting: true,
  };
  return buildImageLecture(i18n.getFixedT('vi'), 'vi', input)!;
}

function env(aspect: AspectRatio): PaintEnv {
  return { t: i18n.getFixedT('vi'), language: 'vi', layout: frameLayout(aspect), images: new Map([['a1', { source: {} as CanvasImageSource, rgba: new Uint8ClampedArray(224 * 224 * 4).fill(200), size: 224 }]]) };
}

describe('frameLayout', () => {
  test.each(['16:9', '9:16'] as const)('%s: các vùng nằm trong khung và không chồng nhau theo chiều dọc', (aspect) => {
    const { size, header, visual, subtitle } = frameLayout(aspect);
    expect(size).toEqual(FRAME_SIZES[aspect]);
    for (const r of [header, visual, subtitle]) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(size.width);
      expect(r.y + r.h).toBeLessThanOrEqual(size.height);
      expect(r.w).toBeGreaterThan(0);
      expect(r.h).toBeGreaterThan(0);
    }
    expect(header.y + header.h).toBeLessThanOrEqual(visual.y);
    expect(visual.y + visual.h).toBeLessThanOrEqual(subtitle.y);
  });

  test('1080p: cùng bố cục, mọi kích thước gấp 1,5 lần 720p (chữ, khoảng cách, vùng)', () => {
    for (const aspect of ['16:9', '9:16'] as const) {
      const hd = frameLayout(aspect);
      const full = frameLayout(aspect, '1080p');
      expect(full.size).toEqual({ width: hd.size.width * 1.5, height: hd.size.height * 1.5 });
      expect(full.visual.y / full.size.height).toBeCloseTo(hd.visual.y / hd.size.height, 2);
      expect(full.fonts.subtitle / hd.fonts.subtitle).toBeCloseTo(1.5, 1);
    }
    expect(frameLayout('9:16', '1080p').size).toEqual({ width: 1080, height: 1920 });
  });

  test('9:16 để trống phần đáy cho nút của ứng dụng điện thoại', () => {
    const { size, subtitle } = frameLayout('9:16');
    expect(subtitle.y + subtitle.h).toBeLessThanOrEqual(size.height * 0.85);
  });
});

describe('sceneAt / cueAt', () => {
  const timeline = buildTimeline(script(), '16:9');

  test('thời điểm 0 là cảnh đầu, cuối video là cảnh cuối ở tiến độ 1', () => {
    expect(sceneAt(timeline, 0)).toEqual({ index: 0, progress: 0 });
    expect(sceneAt(timeline, timeline.duration)).toEqual({ index: timeline.scenes.length - 1, progress: 1 });
  });

  test('khoảng nghỉ giữa hai cảnh vẫn thuộc cảnh trước', () => {
    const first = timeline.scenes[0]!;
    expect(sceneAt(timeline, first.end + 0.01).index).toBe(0);
    expect(sceneAt(timeline, timeline.scenes[1]!.start).index).toBe(1);
  });

  test('cueAt trả đúng đoạn phụ đề, giữa hai câu thì không có', () => {
    const cue = timeline.cues[0]!;
    expect(cueAt(timeline.cues, (cue.start + cue.end) / 2)).toBe(cue);
    expect(cueAt(timeline.cues, -1)).toBeNull();
  });
});

describe('renderFrame', () => {
  test.each(['16:9', '9:16'] as const)('%s: vẽ được mọi cảnh ở đầu, giữa, cuối, toạ độ luôn hữu hạn', (aspect) => {
    const s = script();
    const timeline = buildTimeline(s, aspect);
    expect(s.scenes.map((x) => x.visual.kind)).toEqual(['cover', 'title', 'data', 'pixels', 'quality', 'data-check', 'backgrounds', 'notes', 'network', 'embedding', 'training', 'learning-step', 'prototypes', 'experiments', 'evaluation', 'mistakes', 'cam', 'new-image', 'odd-image', 'limits', 'summary', 'credits', 'outro']);
    for (const scene of timeline.scenes) {
      for (const f of [0, 0.5, 1]) {
        const { ctx, texts, badCoords } = fakeContext();
        renderFrame(ctx, { script: s, timeline, time: scene.start + (scene.end - scene.start) * f, burnSubtitles: true }, env(aspect));
        expect(badCoords).toEqual([]);
        const shown = s.scenes[timeline.scenes.indexOf(scene)]!;
        if (shown.id !== 'outro' && shown.id !== 'cover') expect(texts.some((x) => x.text === shown.title)).toBe(true);
      }
    }
  });

  test('in phụ đề đúng đoạn đang nói; tắt thì không in', () => {
    const s = script();
    const timeline = buildTimeline(s, '16:9');
    const cue = timeline.cues[2]!;
    const time = (cue.start + cue.end) / 2;
    const on = fakeContext();
    renderFrame(on.ctx, { script: s, timeline, time, burnSubtitles: true }, env('16:9'));
    const firstLine = cue.text.split(String.fromCharCode(10))[0]!;
    expect(on.texts.map((x) => x.text).join(' ')).toContain(firstLine.split(' ')[0]);
    const off = fakeContext();
    renderFrame(off.ctx, { script: s, timeline, time, burnSubtitles: false }, env('16:9'));
    expect(off.texts.length).toBeLessThan(on.texts.length);
  });

  test('cảnh Tóm lại vẽ ba thẻ: kết quả, cần cải thiện (cặp lớp hay nhầm), câu hỏi', () => {
    const s = script();
    const timeline = buildTimeline(s, '16:9');
    const index = s.scenes.findIndex((x) => x.id === 'summary');
    const { ctx, texts } = fakeContext();
    renderFrame(ctx, { script: s, timeline, time: timeline.scenes[index]!.end, burnSubtitles: false }, env('16:9'));
    const all = texts.map((x) => x.text).join(' | ');
    expect(all).toContain('Kết quả');
    expect(all).toContain('Cần cải thiện');
    expect(all).toContain('Câu hỏi cho cả lớp');
    expect(all).toContain('Gỉ sắt');
  });

  test('cảnh kết: dòng chữ LUP Machine, không có thanh tiêu đề cảnh', () => {
    const s = script();
    const timeline = buildTimeline(s, '9:16');
    const last = timeline.scenes.at(-1)!;
    const { ctx, texts, badCoords } = fakeContext();
    renderFrame(ctx, { script: s, timeline, time: last.end, burnSubtitles: true }, env('9:16'));
    expect(badCoords).toEqual([]);
    const all = texts.map((x) => x.text).join(' ');
    expect(all).toContain('Trải nghiệm huấn luyện mô hình AI');
    expect(all).toContain('https://vantupham.github.io/lupmachine');
    // "LUP Machine" luôn nằm trọn trên một dòng (dấu cách không ngắt).
    expect(texts.some((x) => x.text.endsWith(`LUP${String.fromCharCode(0xa0)}Machine`))).toBe(true);
    expect(texts.some((x) => x.text === s.scenes.at(-1)!.title)).toBe(false);
  });

  test('thanh tiêu đề có nhãn Bước n/6 ở các cảnh thuộc 6 bước', () => {
    const s = script();
    const timeline = buildTimeline(s, '16:9');
    const index = s.scenes.findIndex((x) => x.id === 'network');
    const { ctx, texts } = fakeContext();
    renderFrame(ctx, { script: s, timeline, time: timeline.scenes[index]!.start + 0.1, burnSubtitles: false }, env('16:9'));
    expect(texts.map((x) => x.text)).toContain('Bước 3/6');
    const title = fakeContext();
    renderFrame(title.ctx, { script: s, timeline, time: 0, burnSubtitles: false }, env('16:9'));
    expect(title.texts.some((x) => x.text.startsWith('Bước'))).toBe(false);
  });

  test('cảnh có ảnh mang giấy phép thì ghi công ngay trên khung; cảnh ghi công liệt kê tác giả và nguồn', () => {
    const s = script();
    const timeline = buildTimeline(s, '16:9');
    const at = (id: string) => timeline.scenes[s.scenes.findIndex((x) => x.id === id)]!;
    const data = fakeContext();
    renderFrame(data.ctx, { script: s, timeline, time: at('data').end, burnSubtitles: false }, env('16:9'));
    expect(data.texts.map((x) => x.text)).toContain('Ảnh: Nguyễn Văn A (CC BY 2.0)');
    const credits = fakeContext();
    renderFrame(credits.ctx, { script: s, timeline, time: at('credits').end, burnSubtitles: false }, env('16:9'));
    const all = credits.texts.map((x) => x.text).join(' | ');
    expect(all).toContain('Nguyễn Văn A · CC BY 2.0');
    expect(all).toContain('https://example.org/a1');
  });

  test('có giọng máy: câu dẫn nói cả ảnh và giọng máy, liệt kê ghi công giọng máy', () => {
    const credits = [{ author: 'VAIS-1000 (dữ liệu học của giọng máy)', source: 'ieee-dataport.org/x', license: 'CC BY 4.0', licenseUrl: '' }];
    const scene = { id: 'credits' as const, title: 'Ghi công', step: null, lines: [], visual: { kind: 'credits' as const, credits, hasVoice: true }, holdSeconds: 4 };
    const s: LectureScript = { language: 'vi', level: 'explore', images: [], scenes: [scene] };
    const { ctx, texts } = fakeContext();
    renderFrame(ctx, { script: s, timeline: buildTimeline(s, '16:9'), time: 3, burnSubtitles: false }, env('16:9'));
    const all = texts.map((x) => x.text).join(' | ');
    expect(all).toContain('giọng máy trong video');
    expect(all).toContain('VAIS-1000 (dữ liệu học của giọng máy) · CC BY 4.0');
  });

  test('khổ dọc: cảnh thưa (sơ đồ mạng) có thẻ "Điều cần nhớ" ở nửa dưới; khổ ngang thì không', () => {
    const s = script();
    const at = (aspect: AspectRatio) => {
      const timeline = buildTimeline(s, aspect);
      const i = s.scenes.findIndex((x) => x.id === 'network');
      const { ctx, texts, badCoords } = fakeContext();
      renderFrame(ctx, { script: s, timeline, time: timeline.scenes[i]!.end - 0.1, burnSubtitles: false }, env(aspect));
      expect(badCoords).toEqual([]);
      return texts;
    };
    const portrait = at('9:16');
    const label = portrait.find((x) => x.text === 'Điều cần nhớ');
    expect(label).toBeDefined();
    expect(label!.y).toBeGreaterThan(frameLayout('9:16').visual.y + frameLayout('9:16').visual.h * 0.5);
    expect(portrait.map((x) => x.text).join(' ')).toContain('Máy chỉ học phần cuối');
    expect(at('16:9').some((x) => x.text === 'Điều cần nhớ')).toBe(false);
  });

  test.each([
    ['vi', vi.lecture.canvas.keyCards],
    ['en', en.lecture.canvas.keyCards],
  ] as const)('%s: mọi câu "Điều cần nhớ" vừa khít thẻ ở khổ dọc (thu nhỏ chữ, không tràn)', (_lang, cards) => {
    const layout = frameLayout('9:16');
    const { ctx } = fakeContext();
    const cardH = layout.visual.h * 0.42 - layout.fonts.body;
    const room = cardH - layout.fonts.body * 1.1 * 1.6 - layout.fonts.small * 1.8;
    for (const text of Object.values(cards)) {
      const fitted = fitKeyCardText(ctx, text, layout.visual.w - layout.fonts.body * 2.2, room, { max: layout.fonts.title, min: layout.fonts.body });
      expect(fitted.lines.length * fitted.size * 1.25).toBeLessThanOrEqual(room);
      expect(fitted.lines.join(' ')).not.toContain('…');
    }
  });

  test('câu quá dài cho thẻ: giữ số dòng vừa chỗ, kết thúc bằng "…"', () => {
    const { ctx } = fakeContext();
    const fitted = fitKeyCardText(ctx, 'rất dài '.repeat(60), 300, 100, { max: 40, min: 30 });
    expect(fitted.size).toBe(30);
    expect(fitted.lines.length).toBe(Math.floor(100 / (30 * 1.25)));
    expect(fitted.lines.at(-1)).toContain('…');
  });

  test('cảnh Giới hạn nhiều lớp không chia chỗ cho thẻ (chip các lớp cần đủ chiều cao)', () => {
    const limits = (n: number) => ({ id: 'limits' as const, title: 'Giới hạn', step: 6 as const, lines: [], visual: { kind: 'limits' as const, classNames: Array.from({ length: n }, (_, i) => `Lớp ${i}`) } });
    expect(keyCardOf(limits(3), env('9:16'))).toBe('limits');
    expect(keyCardOf(limits(8), env('9:16'))).toBeNull();
    expect(keyCardOf(limits(3), env('16:9'))).toBeNull();
  });

  test('bìa hiện rõ ngay khung đầu (ảnh xem trước của video): tên dự án, LUP Machine, link; không thanh tiêu đề', () => {
    const s = script();
    const timeline = buildTimeline(s, '9:16');
    const { ctx, texts } = fakeContext();
    renderFrame(ctx, { script: s, timeline, time: 0, burnSubtitles: false }, env('9:16'));
    const all = texts.map((x) => x.text).join(' | ');
    expect(all).toContain('LUP Machine');
    expect(all).toContain('https://vantupham.github.io/lupmachine');
    expect(all).toContain('Thực hiện với LUP Machine');
    expect(texts.some((x) => x.text === 'Bìa')).toBe(false);
  });

  test('cảnh mở đầu: hàng ảnh thật của dự án lần lượt hiện ra', () => {
    const s = script();
    const timeline = buildTimeline(s, '9:16');
    const drawn: number[] = [];
    const titleScene = timeline.scenes[1]!;
    for (const time of [titleScene.start, titleScene.end - 0.1]) {
      const fake = fakeContext();
      let images = 0;
      const ctx = Object.assign(fake.ctx, { drawImage: () => void images++ });
      renderFrame(ctx, { script: s, timeline, time, burnSubtitles: false }, env('9:16'));
      drawn.push(images);
    }
    // Đầu cảnh chưa hiện ảnh; cuối cảnh đủ các ảnh đã tải (dữ liệu thử chỉ có ảnh a1).
    expect(drawn).toEqual([0, 1]);
  });

  test('bản ngắn: phụ đề karaoke chữ to, từ đang đọc sáng màu vàng, nằm trong vùng an toàn khổ dọc', () => {
    const base = script();
    const s: LectureScript = { ...base, format: 'short' };
    const timeline = buildTimeline(s, '9:16');
    const cue = timeline.cues[1]!;
    const fills: { text: string; color: string; x: number; y: number }[] = [];
    const fake = fakeContext();
    const ctx = Object.assign(fake.ctx, {
      fillText(text: string, x: number, y: number) {
        fills.push({ text, color: String((ctx as unknown as { fillStyle: string }).fillStyle), x, y });
      },
    });
    renderFrame(ctx, { script: s, timeline, time: cue.start + 0.01, burnSubtitles: true }, env('9:16'));
    const words = cue.text.split(/\s+/);
    const drawn = fills.filter((f) => words.includes(f.text));
    expect(drawn.length).toBeGreaterThanOrEqual(words.length);
    expect(drawn.find((f) => f.text === words[0])!.color).toBe('#facc15');
    const { width, height } = FRAME_SIZES['9:16'];
    for (const f of drawn) {
      expect(f.y).toBeLessThanOrEqual(height * 0.8);
      expect(f.x).toBeLessThan(width * 0.86);
    }
  });

  test('bản ngắn: tên lớp dài thì thu nhỏ chữ, tối đa 3 dòng, không chữ nào tràn mép phải', () => {
    const base = script();
    const s: LectureScript = { ...base, format: 'short' };
    const timeline = buildTimeline(s, '9:16');
    // Đoạn phụ đề dài nhất thực tế (2 dòng × ~28 chữ) với hai tên lớp rất dài viết liền.
    const long = { start: 0, end: 5, text: 'Ảnh Mộttênlớprấtrấtdàiliềnnhau này bị đoán là chữ Mộttênlớprấtrấtdàiliềnnhau chữ chữ' };
    const fake = fakeContext();
    const ys = new Set<number>();
    let maxRight = 0;
    const ctx = Object.assign(fake.ctx, {
      fillText(text: string, x: number, y: number) {
        if (/^(chữ|Mộttên|Ảnh|này|bị|đoán|là)$|^Mộttên/.test(text)) {
          ys.add(Math.round(y));
          maxRight = Math.max(maxRight, x + fake.ctx.measureText(text).width);
        }
      },
    });
    renderFrame(ctx, { script: s, timeline: { ...timeline, cues: [long] }, time: 1, burnSubtitles: true }, env('9:16'));
    expect(ys.size).toBeLessThanOrEqual(3);
    expect(maxRight).toBeLessThanOrEqual(FRAME_SIZES['9:16'].width * 0.86);
  });

  test('nhiều tác giả: cảnh ghi công lật trang, mọi tác giả đều hiện và nằm trong khung', () => {
    const credits = Array.from({ length: 30 }, (_, i) => ({ author: `Tác giả ${i + 1}`, source: `https://example.org/${i}`, license: 'CC BY 2.0', licenseUrl: '' }));
    const scene = { id: 'credits' as const, title: 'Ghi công ảnh', step: null, lines: [], visual: { kind: 'credits' as const, credits }, holdSeconds: creditPages(30) * 4 };
    const s: LectureScript = { language: 'vi', level: 'explore', images: [], scenes: [scene] };
    const timeline = buildTimeline(s, '9:16');
    const seen = new Set<string>();
    const layout = frameLayout('9:16');
    for (let p = 0; p < creditPages(30); p++) {
      const { ctx, texts, badCoords } = fakeContext();
      renderFrame(ctx, { script: s, timeline, time: ((p + 0.5) / creditPages(30)) * timeline.duration, burnSubtitles: false }, env('9:16'));
      expect(badCoords).toEqual([]);
      for (const t of texts) {
        if (t.text.startsWith('Tác giả')) {
          seen.add(t.text);
          expect(t.y).toBeLessThan(layout.visual.y + layout.visual.h);
        }
      }
    }
    expect(seen.size).toBe(30);
  });

  test.each(['16:9', '9:16'] as const)('%s: cảnh Vector đặc trưng vẽ đủ ô, có độ giống cosine, toạ độ hữu hạn', (aspect) => {
    const values = (k: number) => Array.from({ length: 1280 }, (_, i) => ((i * (k + 3)) % 17) / 17);
    const scene = {
      id: 'features' as const,
      title: 'Vector đặc trưng',
      step: 3 as const,
      lines: [{ display: 'Ba ảnh.', spoken: 'Ba ảnh.' }],
      visual: {
        kind: 'features' as const,
        items: [0, 1, 2].map((k) => ({ imageId: `x${k}`, classIndex: k === 2 ? 1 : 0, values: values(k) })),
        sameClass: 0.873,
        otherClass: 0.412,
      },
    };
    const s: LectureScript = { language: 'vi', level: 'explore', images: [], scenes: [scene] };
    const timeline = buildTimeline(s, aspect);
    const { ctx, texts, badCoords } = fakeContext();
    renderFrame(ctx, { script: s, timeline, time: timeline.duration, burnSubtitles: false }, env(aspect));
    expect(badCoords).toEqual([]);
    const all = texts.map((x) => x.text).join(' | ');
    expect(all).toContain('0,87');
    expect(all).toContain('0,41');
    expect(all).toContain('1.280 số đặc trưng');
  });

  test('cảnh Ảnh là một bảng số hiện đúng ba số đỏ, lục, lam đọc từ ảnh', () => {
    const s = script();
    const timeline = buildTimeline(s, '9:16');
    const index = s.scenes.findIndex((x) => x.id === 'pixels');
    const { ctx, texts, badCoords } = fakeContext();
    renderFrame(ctx, { script: s, timeline, time: timeline.scenes[index]!.end, burnSubtitles: false }, env('9:16'));
    expect(badCoords).toEqual([]);
    // Ảnh giả toàn giá trị 200: 4 × 4 điểm × 3 số.
    expect(texts.filter((x) => x.text === '200')).toHaveLength(48);
    expect(texts.map((x) => x.text).join(' ')).toContain('224 × 224 điểm × 3 màu = 150.528 số');
  });

  test('cảnh Đánh giá vẽ đủ ô ma trận với số đếm thật', () => {
    const s = script();
    const timeline = buildTimeline(s, '16:9');
    const index = s.scenes.findIndex((x) => x.id === 'evaluation');
    const { ctx, texts } = fakeContext();
    renderFrame(ctx, { script: s, timeline, time: timeline.scenes[index]!.end, burnSubtitles: false }, env('16:9'));
    const counts = texts.map((x) => x.text).filter((x) => /^\d+$/.test(x));
    // Ma trận [[1,0,0],[1,1,0],[0,0,1]]: năm ô 0, bốn ô 1.
    expect(counts.sort()).toEqual(['0', '0', '0', '0', '0', '1', '1', '1', '1']);
  });
});
