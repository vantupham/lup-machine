import i18n from '@/i18n';
import { poseFeatures, type PoseKind } from '@/core/pose/features';
import { poseDataset } from '@/core/pose/synthetic-poses';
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
import { buildTrialLecture } from './build-trial-script';
import { poseDescriber } from './pose-describer';
import { vectorLectureInput, type VectorLectureState } from './vector-lecture-input';

const vi = i18n.getFixedT('vi');
const en = i18n.getFixedT('en');

const VI_NAMES: Record<string, string> = { 'arms-up': 'Giơ tay', 'arms-out': 'Dang tay', 'hands-on-hips': 'Chống hông', 'arms-down': 'Buông tay', open: 'Xòe', fist: 'Nắm', victory: 'Chiến thắng' };

function data(kind: PoseKind): VectorData {
  const poses = poseDataset(kind, 1);
  const ids = [...new Set(poses.map((p) => p.pose))];
  const names = ids.map((id) => VI_NAMES[id] ?? id);
  const examples = poses.flatMap((p, i) => {
    const features = poseFeatures(kind, p.keypoints);
    return features ? [{ id: `pose-${i}`, label: ids.indexOf(p.pose), features }] : [];
  });
  const prepared = prepareVectors(examples, names, { testRatio: 0.25, seed: 1 });
  if (!prepared.ok) throw new Error(prepared.error.code);
  return prepared.data;
}

function state(kind: PoseKind, model: VectorModelSettings['kind'] = 'logistic'): VectorLectureState {
  const d = data(kind);
  const settings: VectorModelSettings = { kind: model, c: 1, k: 3 };
  const current = trainVectorModel(d, settings);
  const evaluation = evaluateVectors(current, d);
  const record: TrialRecord = {
    id: 't1',
    projectId: 'p',
    number: 1,
    createdAt: '2026-12-04T00:00:00Z',
    settings: { ...settings },
    split: { testRatio: 0.25, seed: 1 },
    data: { fingerprint: 'f', train: d.train.ys.length, test: d.test.ys.length, classNames: [...d.classNames] },
    metric: 'accuracy',
    scores: { train: evaluation.trainAccuracy, test: evaluation.testAccuracy },
  };
  return { projectName: 'Thể dục', data: d, settings, current, evaluation, trials: [record], problems: [], notes: [], modelCard: null };
}

function build(kind: PoseKind, level: 'explore' | 'expert' = 'expert', t = vi, lang = 'vi', model: VectorModelSettings['kind'] = 'logistic'): LectureScript {
  return buildTrialLecture(t, lang, vectorLectureInput(t, state(kind, model), poseDescriber(t, kind), { level, includeStudentWriting: false }))!;
}

const ids = (script: LectureScript) => script.scenes.map((s) => s.id);
const allText = (script: LectureScript) => script.scenes.flatMap((s) => [s.title, ...s.lines.flatMap((l) => [l.display, l.spoken])]).join('\n');

describe('video bài giảng dự án tư thế', () => {
  test.each([
    ['body', 17, 34, 'cổ tay trái, ngang'],
    ['hand', 21, 42, 'đầu ngón cái, ngang'],
  ] as const)('%s: khung xương mẫu, %i khớp thành %i con số, khớp quan trọng nhất', (kind, joints, total, firstCell) => {
    const script = build(kind);
    expect(script.subject).toBe('pose');
    expect(ids(script)).toEqual(['cover', 'title', 'data', 'sample', 'quality', 'vector', 'trials', 'evaluation', 'importance', 'prediction', 'limits', 'summary', 'outro']);
    const sample = script.scenes.find((s) => s.visual.kind === 'sample')!.visual;
    const figure = sample.kind === 'sample' && sample.show.type === 'figures' ? sample.show.items[0]!.figure : null;
    expect(figure?.type === 'skeleton' && figure.points).toHaveLength(joints);
    // Khớp mô hình không thấy rõ thì không vẽ; đa số khớp phải có.
    expect(figure?.type === 'skeleton' && figure.points.filter((p) => p !== null).length).toBeGreaterThan(joints / 2);
    const vector = script.scenes.find((s) => s.visual.kind === 'vector')!.visual;
    expect(vector).toMatchObject({ kind: 'vector', total });
    expect(vector.kind === 'vector' && vector.cells[0]!.label).toBe(firstCell);
    const importance = script.scenes.find((s) => s.visual.kind === 'importance')!.visual;
    expect(importance.kind === 'importance' && importance.items).toHaveLength(6);
    expect(script.scenes.find((s) => s.visual.kind === 'prediction')!.visual).toMatchObject({ figure: { type: 'skeleton' } });
  });

  test('k-NN: không có cảnh khớp quan trọng', () => {
    expect(ids(build('body', 'expert', vi, 'vi', 'knn'))).not.toContain('importance');
  });

  test('không còn biến {{...}} hay khóa chưa dịch; lời đọc tiếng Việt không còn chữ số và không phải đánh vần', () => {
    for (const [t, lang] of [[vi, 'vi'], [en, 'en']] as const) {
      for (const level of ['explore', 'expert'] as const) {
        const script = build('hand', level, t, lang);
        expect(allText(script)).not.toMatch(/\{\{|\}\}|lecture\.|pose\.joints/);
        expect(allText(buildShortLecture(script, t, lang)!)).not.toMatch(/\{\{|\}\}|lecture\./);
      }
    }
    const spoken = build('body').scenes.flatMap((s) => s.lines.map((l) => l.spoken));
    expect(spoken.filter((s) => /\d/.test(s))).toEqual([]);
    const words = Array.from(spoken.join(' ').matchAll(/[\p{L}\p{N}]+/gu), ([w]) => w).filter((w) => w.length > 1);
    expect(words.filter((w) => isSpelledOut(w))).toEqual([]);
    expect(phonemizeVi(spoken.join(' ')).length).toBeGreaterThan(10);
  });

  test.each(['16:9', '9:16'] as const)('%s: vẽ được mọi cảnh, chữ riêng của tư thế', (aspect) => {
    const script = build('body');
    const timeline = buildTimeline(script, aspect);
    const { ctx, texts, badCoords } = fakeContext();
    const env = { t: vi, language: 'vi', layout: frameLayout(aspect), images: new Map() };
    for (const s of timeline.scenes) renderFrame(ctx, { script, timeline, time: s.start + (s.end - s.start) * 0.9, burnSubtitles: true }, env);
    expect(badCoords).toEqual([]);
    const drawn = texts.map((x) => x.text).join('\n');
    expect(drawn).not.toMatch(/lecture\.|\{\{/);
    expect(drawn).toContain('tư thế Kiểm tra đoán đúng');
    expect(drawn).toContain('Video bài giảng: dạy máy nhận ra tư thế');
  });
});
