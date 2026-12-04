import i18n from '@/i18n';
import { parseCsv } from '@/core/tabular/csv';
import { summarizeColumns } from '@/core/tabular/columns';
import { prepareData, type PreparedData } from '@/core/tabular/prepare';
import { evaluateTabular, trainTabular } from '@/core/tabular/models';
import type { TrialRecord } from '@/storage/db';
import type { TabularConfig } from '@/storage/schemas/tabular';
import { phonemizeVi } from '@/core/tts/vi-g2p';
import { isSpelledOut } from '@/core/tts/vi-respell';
import { buildShortLecture } from '../build-short-script';
import type { LectureScript } from '../lecture-script';
import { buildTimeline } from '../script-timeline';
import { frameLayout } from '../render/frame-layout';
import { renderFrame } from '../render/render-frame';
import { fakeContext } from '../render/fake-canvas';
import { buildPostText } from '../share/post-text';
import { buildTrialLecture } from './build-trial-script';
import { tabularLectureInput, type TabularLectureState } from './tabular-lecture-input';

const vi = i18n.getFixedT('vi');
const en = i18n.getFixedT('en');

/** Bảng 40 dòng: chiều dài và cân nặng quyết định loài; cột "Khu vực" là chữ. */
function csv(): string {
  const rows = ['Chiều dài,Cân nặng,Khu vực,Loài'];
  for (let i = 0; i < 40; i++) {
    const big = i % 2 === 0;
    rows.push(`${big ? 40 + (i % 7) : 20 + (i % 5)},${big ? 4000 + i * 10 : 2500 + i * 5},${i % 3 === 0 ? 'Bắc' : 'Nam'},${big ? 'Lớn' : 'Nhỏ'}`);
  }
  return rows.join('\n');
}

function setup(task: 'classification' | 'regression', kind: TabularConfig['model']['kind']) {
  const parsed = parseCsv(csv());
  if (!parsed.ok) throw new Error('csv');
  const table = parsed.table;
  const columns = summarizeColumns(table);
  const config: TabularConfig =
    task === 'classification'
      ? { target: 'Loài', features: ['Chiều dài', 'Cân nặng', 'Khu vực'], task, testRatio: 0.25, seed: 1, model: { kind, c: 1, maxDepth: 3, criterion: 'gini', k: 3 } }
      : { target: 'Cân nặng', features: ['Chiều dài', 'Khu vực'], task, testRatio: 0.25, seed: 1, model: { kind, c: 1, maxDepth: 3, criterion: 'gini', k: 3 } };
  const prepared = prepareData(table, columns, config);
  if (!prepared.ok) throw new Error(prepared.error.code);
  return { table, config, data: prepared.data };
}

function trial(number: number, data: PreparedData, config: TabularConfig, scores: { train: number | null; test: number | null }, extra: Partial<TrialRecord> = {}): TrialRecord {
  return {
    id: `t${number}`,
    projectId: 'p',
    number,
    createdAt: '2026-12-04T00:00:00Z',
    settings: { ...config.model, target: config.target, features: config.features.join(', ') },
    split: { testRatio: config.testRatio, seed: config.seed },
    data: { fingerprint: 'f', train: data.train.y.length, test: data.test.y.length, classNames: [...data.classNames] },
    metric: data.task === 'classification' ? 'accuracy' : 'r2',
    scores,
    ...extra,
  };
}

function state(task: 'classification' | 'regression', kind: TabularConfig['model']['kind'], overrides: Partial<TabularLectureState> = {}): TabularLectureState {
  const { table, config, data } = setup(task, kind);
  const current = trainTabular(data, config.model);
  const evaluation = evaluateTabular(current, data);
  const score = (s: { accuracy: number | null } | { r2: number | null }) => ('accuracy' in s ? s.accuracy : s.r2);
  // Kho trả về lần mới nhất trước.
  const trials = [
    trial(2, data, config, { train: score(evaluation.train), test: score(evaluation.test) }, { guess: 0.8, conclusion: 'Cân nặng quan trọng nhất.' }),
    trial(1, data, { ...config, model: { ...config.model, kind: task === 'classification' ? 'knn' : 'knn-regression' } }, { train: 0.7, test: 0.6 }),
  ];
  return {
    projectName: 'Chim cánh cụt',
    table,
    config,
    data,
    current,
    evaluation,
    trials,
    problems: ['Chỉ có 40 dòng: kết quả Kiểm tra sẽ dao động nhiều khi chia lại.'],
    notes: [{ step: 'train', text: 'Thử cây quyết định trước.' }],
    modelCard: null,
    ...overrides,
  };
}

function build(s: TabularLectureState, level: 'explore' | 'expert' = 'expert', t = vi, lang = 'vi', includeStudentWriting = false): LectureScript {
  return buildTrialLecture(t, lang, tabularLectureInput(t, lang, s, { level, includeStudentWriting }))!;
}

const ids = (script: LectureScript) => script.scenes.map((s) => s.id);
const allText = (script: LectureScript) => script.scenes.flatMap((s) => [s.title, ...s.lines.flatMap((l) => [l.display, l.spoken])]).join('\n');

describe('video bài giảng dự án bảng số', () => {
  test('phân loại: đủ 6 bước theo thứ tự, không có ảnh nào', () => {
    const script = build(state('classification', 'logistic'));
    expect(ids(script)).toEqual(['cover', 'title', 'data', 'sample', 'quality', 'vector', 'trials', 'evaluation', 'importance', 'prediction', 'limits', 'summary', 'outro']);
    expect(script.subject).toBe('tabular');
    expect(script.images).toEqual([]);
    expect(script.scenes.map((s) => s.step)).toEqual([null, null, 1, 1, 2, 3, 4, 5, 5, 6, 6, null, null]);
  });

  test('hồi quy: cảnh Dự đoán so với thật thay cho ma trận nhầm lẫn, điểm là R²', () => {
    const script = build(state('regression', 'linear'));
    expect(ids(script)).toContain('regression');
    expect(ids(script)).not.toContain('evaluation');
    const trials = script.scenes.find((s) => s.visual.kind === 'trials')!;
    expect(trials.visual).toMatchObject({ kind: 'trials', metric: 'r2' });
    const summary = script.scenes.find((s) => s.visual.kind === 'summary')!;
    expect(summary.visual).toMatchObject({ score: { split: 'test', metric: 'r2' } });
    expect(allText(script)).toContain('R²');
    expect(script.scenes.flatMap((s) => s.lines.map((l) => l.spoken)).join(' ')).toContain('e rờ bình phương');
  });

  test('nhật ký theo thứ tự thời gian, lần cuối là mô hình đang giảng', () => {
    const script = build(state('classification', 'tree'));
    const trials = script.scenes.find((s) => s.visual.kind === 'trials')!;
    expect(trials.visual).toMatchObject({ model: 'cây quyết định', runs: [{ number: 1 }, { number: 2 }] });
    expect(trials.lines.map((l) => l.display).join(' ')).toContain('độ sâu tối đa 3');
    const importance = script.scenes.find((s) => s.visual.kind === 'importance')!;
    expect(importance.lines.map((l) => l.display).join(' ')).toContain('cây quyết định');
  });

  test('k-NN không có cảnh cột quan trọng (không có trọng số để đọc)', () => {
    expect(ids(build(state('classification', 'knn')))).not.toContain('importance');
  });

  test('mô hình đang mở không phải lần chạy cuối (đã đổi cài đặt / mở lại trang): bỏ các cảnh cần mô hình', () => {
    const s = state('classification', 'logistic');
    for (const script of [build({ ...s, current: null, evaluation: null }), build({ ...s, config: { ...s.config, model: { ...s.config.model, c: 10 } } })]) {
      expect(ids(script)).not.toContain('evaluation');
      expect(ids(script)).not.toContain('prediction');
      expect(ids(script)).not.toContain('importance');
      expect(ids(script)).toContain('trials');
    }
  });

  test('chưa huấn luyện lần nào: không có kịch bản', () => {
    expect(buildTrialLecture(vi, 'vi', tabularLectureInput(vi, 'vi', state('classification', 'logistic', { trials: [] }), { level: 'explore', includeStudentWriting: false }))).toBeNull();
  });

  test('chữ học sinh viết chỉ có khi được phép: kết luận và ghi chép sổ tay', () => {
    const s = state('classification', 'logistic');
    expect(allText(build(s))).not.toContain('Cân nặng quan trọng nhất');
    const withWriting = build(s, 'expert', vi, 'vi', true);
    expect(allText(withWriting)).toContain('Cân nặng quan trọng nhất');
    expect(ids(withWriting)).toContain('notes-4');
    expect(ids(withWriting).indexOf('notes-4')).toBe(ids(withWriting).indexOf('trials') + 1);
  });

  test('không còn biến {{...}} hay khóa chưa dịch, ở cả hai ngôn ngữ, hai mức và hai loại bài toán', () => {
    for (const [t, lang] of [
      [vi, 'vi'],
      [en, 'en'],
    ] as const) {
      for (const level of ['explore', 'expert'] as const) {
        for (const [task, kind] of [
          ['classification', 'logistic'],
          ['regression', 'linear'],
        ] as const) {
          const script = build(state(task, kind), level, t, lang, true);
          expect(allText(script)).not.toMatch(/\{\{|\}\}|lecture\./);
          const short = buildShortLecture(script, t, lang)!;
          expect(allText(short)).not.toMatch(/\{\{|\}\}|lecture\./);
        }
      }
    }
  });

  test('lời đọc tiếng Việt không còn chữ số, giọng máy đọc được (không đánh vần từng chữ)', () => {
    for (const [task, kind] of [
      ['classification', 'logistic'],
      ['regression', 'linear'],
    ] as const) {
      const script = build(state(task, kind));
      const spoken = script.scenes.flatMap((s) => s.lines.map((l) => l.spoken));
      expect(spoken.filter((s) => /\d/.test(s))).toEqual([]);
      const words = Array.from(spoken.join(' ').matchAll(/[\p{L}\p{N}]+/gu), ([w]) => w).filter((w) => w.length > 1);
      expect(words.filter((w) => isSpelledOut(w))).toEqual([]);
      expect(phonemizeVi(spoken.join(' ')).length).toBeGreaterThan(10);
    }
  });

  test('bản ngắn: mở đầu, cho máy học bao nhiêu dòng, điểm, thử dòng mới, lời mời', () => {
    const short = buildShortLecture(build(state('classification', 'logistic'), 'explore'), vi, 'vi')!;
    expect(short.scenes.map((s) => s.visual.kind)).toEqual(['cover', 'title', 'data', 'trials', 'prediction', 'outro']);
    expect(short.scenes[2]!.lines[0]!.display).toContain('dòng');
    const regression = buildShortLecture(build(state('regression', 'linear'), 'explore'), vi, 'vi')!;
    expect(regression.scenes[1]!.lines[0]!.display).toContain('Cân nặng');
  });

  test('bài đăng gợi ý: câu giới thiệu bảng số, hồi quy hỏi "đoán được … không"', () => {
    const script = build(state('regression', 'linear'));
    const text = buildPostText(vi, 'vi', { projectName: 'Chim cánh cụt', classNames: ['Cân nặng'], script });
    expect(text).toContain('tự đoán được Cân nặng');
    expect(text).toContain('bảng số');
  });

  test.each(['16:9', '9:16'] as const)('%s: vẽ được mọi cảnh, chữ riêng của bảng số, không toạ độ lỗi', (aspect) => {
    for (const [task, kind] of [
      ['classification', 'logistic'],
      ['regression', 'linear'],
    ] as const) {
      const script = build(state(task, kind));
      const timeline = buildTimeline(script, aspect);
      const { ctx, texts, badCoords } = fakeContext();
      const env = { t: vi, language: 'vi', layout: frameLayout(aspect), images: new Map() };
      for (const s of timeline.scenes) renderFrame(ctx, { script, timeline, time: s.start + (s.end - s.start) * 0.9, burnSubtitles: true }, env);
      expect(badCoords).toEqual([]);
      const drawn = texts.map((x) => x.text).join('\n');
      expect(drawn).not.toMatch(/lecture\.|\{\{/);
      expect(drawn).toContain('Bước 4/6');
      expect(drawn).toContain(task === 'classification' ? 'dòng Kiểm tra đoán đúng' : 'trên tập Kiểm tra');
      expect(drawn).toContain('Video bài giảng: dạy máy học từ bảng số');
    }
  });
});

test('bảng lớn: cảnh hồi quy vẽ tối đa 200 chấm, R² vẫn tính trên mọi dòng', () => {
  const s = state('regression', 'linear');
  const many = Array.from({ length: 1000 }, (_, i) => i);
  const data = { ...s.data, test: { ...s.data.test, y: many, rowNumbers: many.map((i) => (i % 40) + 1), raw: many.map(() => s.data.test.raw[0]!), scaled: many.map(() => s.data.test.scaled[0]!) } };
  const evaluation = { task: 'regression' as const, train: { mse: 1, r2: 0.9 }, test: { mse: 1, r2: 0.8 }, testPredictions: many };
  const script = build({ ...s, data, evaluation, trials: s.trials.map((t) => ({ ...t, data: { ...t.data, test: 1000 } })) });
  const visual = script.scenes.find((x) => x.visual.kind === 'regression')!.visual;
  expect(visual).toMatchObject({ kind: 'regression', r2: 0.8 });
  expect(visual.kind === 'regression' && visual.points.length).toBeLessThanOrEqual(200);
});
