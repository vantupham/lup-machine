import i18n from '@/i18n';
import { audioFeatures, fitClip } from '@/core/audio/features';
import { SOUND_KINDS, soundDataset } from '@/core/audio/synthetic-sounds';
import { evaluateVectors, prepareVectors, trainVectorModel, type VectorData, type VectorModelSettings } from '@/core/ml/vector-classifier';
import type { TrialRecord } from '@/storage/db';
import { phonemizeVi } from '@/core/tts/vi-g2p';
import { isSpelledOut } from '@/core/tts/vi-respell';
import { buildShortLecture } from '../build-short-script';
import type { LectureScript } from '../lecture-script';
import { buildTimeline } from '../script-timeline';
import { frameLayout } from '../render/frame-layout';
import { renderFrame } from '../render/render-frame';
import { fakeContext } from '../render/fake-canvas';
import { audioDescriber } from './audio-describer';
import { buildTrialLecture } from './build-trial-script';
import { vectorLectureInput, type VectorLectureState } from './vector-lecture-input';

const vi = i18n.getFixedT('vi');
const en = i18n.getFixedT('en');
const NAMES = ['Chuông', 'Còi', 'Trống'];

/** Một lần tính đặc trưng cho cả tệp (ảnh phổ của 48 đoạn mất vài trăm ms). */
const DATA: VectorData = (() => {
  const examples = soundDataset(1).map((s, i) => ({ id: `clip-${i}`, label: SOUND_KINDS.indexOf(s.kind), features: audioFeatures(fitClip(s.signal)) }));
  const prepared = prepareVectors(examples, NAMES, { testRatio: 0.25, seed: 1 });
  if (!prepared.ok) throw new Error(prepared.error.code);
  return prepared.data;
})();

function trial(number: number, settings: VectorModelSettings, scores: { train: number | null; test: number | null }): TrialRecord {
  return {
    id: `t${number}`,
    projectId: 'p',
    number,
    createdAt: '2026-12-04T00:00:00Z',
    settings: { ...settings },
    split: { testRatio: 0.25, seed: 1 },
    data: { fingerprint: 'f', train: DATA.train.ys.length, test: DATA.test.ys.length, classNames: NAMES },
    metric: 'accuracy',
    scores,
  };
}

function state(kind: VectorModelSettings['kind']): VectorLectureState {
  const settings: VectorModelSettings = { kind, c: 1, k: 3 };
  const current = trainVectorModel(DATA, settings);
  const evaluation = evaluateVectors(current, DATA);
  return {
    projectName: 'Nhạc cụ',
    data: DATA,
    settings,
    current,
    evaluation,
    // Kho trả về lần mới nhất trước.
    trials: [trial(2, settings, { train: evaluation.trainAccuracy, test: evaluation.testAccuracy }), trial(1, { kind: kind === 'knn' ? 'logistic' : 'knn', c: 1, k: 3 }, { train: 1, test: 0.8 })],
    problems: [],
    notes: [],
    modelCard: null,
  };
}

function build(s: VectorLectureState, level: 'explore' | 'expert' = 'expert', t = vi, lang = 'vi'): LectureScript {
  return buildTrialLecture(t, lang, vectorLectureInput(t, s, audioDescriber(t), { level, includeStudentWriting: false }))!;
}

const ids = (script: LectureScript) => script.scenes.map((s) => s.id);
const allText = (script: LectureScript) => script.scenes.flatMap((s) => [s.title, ...s.lines.flatMap((l) => [l.display, l.spoken])]).join('\n');

describe('video bài giảng dự án âm thanh', () => {
  test('hồi quy logistic: ảnh phổ mẫu, 160 con số, dải tần quan trọng, thử âm thanh mới có hình', () => {
    const script = build(state('logistic'));
    expect(script.subject).toBe('audio');
    expect(ids(script)).toEqual(['cover', 'title', 'data', 'sample', 'quality', 'vector', 'trials', 'evaluation', 'importance', 'prediction', 'limits', 'summary', 'outro']);
    const sample = script.scenes.find((s) => s.visual.kind === 'sample')!.visual;
    expect(sample).toMatchObject({ kind: 'sample', show: { type: 'figures', classNames: NAMES } });
    expect(sample.kind === 'sample' && sample.show.type === 'figures' && sample.show.items.map((i) => i.classIndex)).toEqual([0, 1, 2, 0]);
    const vector = script.scenes.find((s) => s.visual.kind === 'vector')!.visual;
    expect(vector).toMatchObject({ kind: 'vector', total: 160, caption: 'Một đoạn âm thanh của lớp Chuông' });
    const importance = script.scenes.find((s) => s.visual.kind === 'importance')!.visual;
    expect(importance.kind === 'importance' && importance.items[0]!.label).toMatch(/^dải quanh \d+ Hz$/);
    const prediction = script.scenes.find((s) => s.visual.kind === 'prediction')!.visual;
    expect(prediction).toMatchObject({ kind: 'prediction', figure: { type: 'spectrogram', bands: 40, segments: 4 } });
  });

  test('k-NN: không có cảnh dải tần quan trọng (không có trọng số để đọc)', () => {
    const script = build(state('knn'));
    expect(ids(script)).not.toContain('importance');
    expect(ids(script)).toContain('prediction');
  });

  test('vừa mở lại trang (chưa có mô hình): vẫn có mẫu, dãy số và nhật ký', () => {
    const ids_ = ids(build({ ...state('logistic'), current: null, evaluation: null }));
    expect(ids_).toEqual(expect.arrayContaining(['sample', 'vector', 'trials']));
    expect(ids_).not.toContain('prediction');
  });

  test('không còn biến {{...}} hay khóa chưa dịch; lời đọc tiếng Việt không còn chữ số và không phải đánh vần', () => {
    for (const [t, lang] of [[vi, 'vi'], [en, 'en']] as const) {
      for (const level of ['explore', 'expert'] as const) {
        const script = build(state('logistic'), level, t, lang);
        expect(allText(script)).not.toMatch(/\{\{|\}\}|lecture\./);
        expect(allText(buildShortLecture(script, t, lang)!)).not.toMatch(/\{\{|\}\}|lecture\./);
      }
    }
    const spoken = build(state('logistic')).scenes.flatMap((s) => s.lines.map((l) => l.spoken));
    expect(spoken.filter((s) => /\d/.test(s))).toEqual([]);
    const words = Array.from(spoken.join(' ').matchAll(/[\p{L}\p{N}]+/gu), ([w]) => w).filter((w) => w.length > 1);
    expect(words.filter((w) => isSpelledOut(w))).toEqual([]);
    expect(phonemizeVi(spoken.join(' ')).length).toBeGreaterThan(10);
  });

  test.each(['16:9', '9:16'] as const)('%s: vẽ được mọi cảnh, chữ riêng của âm thanh', (aspect) => {
    const script = build(state('logistic'));
    const timeline = buildTimeline(script, aspect);
    const { ctx, texts, badCoords } = fakeContext();
    const env = { t: vi, language: 'vi', layout: frameLayout(aspect), images: new Map() };
    for (const s of timeline.scenes) renderFrame(ctx, { script, timeline, time: s.start + (s.end - s.start) * 0.9, burnSubtitles: true }, env);
    expect(badCoords).toEqual([]);
    const drawn = texts.map((x) => x.text).join('\n');
    expect(drawn).not.toMatch(/lecture\.|\{\{/);
    expect(drawn).toContain('đoạn Kiểm tra đoán đúng');
    expect(drawn).toContain('Video bài giảng: dạy máy nghe âm thanh');
  });
});
