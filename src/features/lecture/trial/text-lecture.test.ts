import i18n from '@/i18n';
import { evaluateText, prepareText, trainText, type TextData } from '@/core/text/text-model';
import type { TrialRecord } from '@/storage/db';
import type { TextConfig } from '@/storage/schemas/text';
import { phonemizeVi } from '@/core/tts/vi-g2p';
import { isSpelledOut } from '@/core/tts/vi-respell';
import { buildShortLecture } from '../build-short-script';
import type { LectureScript } from '../lecture-script';
import { buildTimeline } from '../script-timeline';
import { frameLayout } from '../render/frame-layout';
import { renderFrame } from '../render/render-frame';
import { fakeContext } from '../render/fake-canvas';
import { buildTrialLecture } from './build-trial-script';
import { textLectureInput, type TextLectureState } from './text-lecture-input';

const vi = i18n.getFixedT('vi');
const en = i18n.getFixedT('en');

const HAPPY = ['hôm nay vui quá', 'mình rất vui', 'trời đẹp vui ghê', 'được điểm cao vui lắm', 'vui vì gặp bạn', 'chuyến đi rất vui'];
const SAD = ['hôm nay buồn quá', 'mình rất buồn', 'trời mưa buồn ghê', 'bị điểm thấp buồn lắm', 'buồn vì xa bạn', 'chuyến đi thật buồn'];

function config(kind: TextConfig['model']['kind']): TextConfig {
  return { kind: 'text', textColumn: 'Câu', labelColumn: 'Cảm xúc', testRatio: 0.25, seed: 1, maxN: 1, model: { kind, alpha: 1, c: 1 } };
}

function setup(): TextData {
  const examples = [...HAPPY.map((text) => ({ text, label: 'Vui' })), ...SAD.map((text) => ({ text, label: 'Buồn' }))];
  const prepared = prepareText(examples, { testRatio: 0.25, seed: 1, maxN: 1 });
  if (!prepared.ok) throw new Error(prepared.error.code);
  return prepared.data;
}

function trial(number: number, data: TextData, cfg: TextConfig, scores: { train: number | null; test: number | null }, extra: Partial<TrialRecord> = {}): TrialRecord {
  return {
    id: `t${number}`,
    projectId: 'p',
    number,
    createdAt: '2026-12-04T00:00:00Z',
    settings: { ...cfg.model, maxN: cfg.maxN },
    split: { testRatio: cfg.testRatio, seed: cfg.seed },
    data: { fingerprint: 'f', train: data.train.y.length, test: data.test.y.length, classNames: [...data.classNames] },
    metric: 'accuracy',
    scores,
    ...extra,
  };
}

function state(kind: TextConfig['model']['kind'], overrides: Partial<TextLectureState> = {}): TextLectureState {
  const data = setup();
  const cfg = config(kind);
  const current = trainText(data, cfg.model);
  const evaluation = evaluateText(current, data);
  return {
    projectName: 'Cảm xúc',
    config: cfg,
    data,
    current,
    evaluation,
    // Kho trả về lần mới nhất trước.
    trials: [
      trial(2, data, cfg, { train: evaluation.trainAccuracy, test: evaluation.testAccuracy }, { conclusion: 'Chữ vui quyết định.' }),
      trial(1, data, config(kind === 'logistic' ? 'naive-bayes' : 'logistic'), { train: 0.9, test: 0.5 }),
    ],
    problems: [],
    notes: [],
    modelCard: null,
    ...overrides,
  };
}

function build(s: TextLectureState, level: 'explore' | 'expert' = 'expert', t = vi, lang = 'vi', includeStudentWriting = false): LectureScript {
  return buildTrialLecture(t, lang, textLectureInput(t, s, { level, includeStudentWriting }))!;
}

const ids = (script: LectureScript) => script.scenes.map((s) => s.id);
const allText = (script: LectureScript) => script.scenes.flatMap((s) => [s.title, ...s.lines.flatMap((l) => [l.display, l.spoken])]).join('\n');

describe('video bài giảng dự án văn bản', () => {
  test.each(['naive-bayes', 'logistic'] as const)('%s: đủ cảnh, câu mẫu, túi từ, từ nghiêng về từng lớp', (kind) => {
    const script = build(state(kind));
    expect(script.subject).toBe('text');
    expect(ids(script)).toEqual(['cover', 'title', 'data', 'sample', 'quality', 'vector', 'trials', 'evaluation', 'importance', 'prediction', 'limits', 'summary', 'outro']);
    const sample = script.scenes.find((s) => s.visual.kind === 'sample')!.visual;
    expect(sample).toMatchObject({ kind: 'sample', show: { type: 'text', classNames: ['Buồn', 'Vui'] } });
    const vector = script.scenes.find((s) => s.visual.kind === 'vector')!.visual;
    expect(vector.kind === 'vector' && vector.cells.every((c) => c.value > 0)).toBe(true);
    const importance = script.scenes.find((s) => s.visual.kind === 'importance')!;
    expect(importance.visual.kind === 'importance' && importance.visual.items.some((i) => i.label.includes('vui'))).toBe(true);
    expect(importance.lines.map((l) => l.display).join(' ')).toContain('kéo câu về phía một lớp');
    const trials = script.scenes.find((s) => s.visual.kind === 'trials')!;
    expect(trials.visual).toMatchObject({ runs: [{ number: 1 }, { number: 2 }] });
    expect(allText(script)).toContain(kind === 'naive-bayes' ? 'Naive Bayes' : 'hồi quy logistic');
  });

  test('đổi cài đặt sau lần chạy cuối: bỏ các cảnh cần mô hình', () => {
    const s = state('naive-bayes');
    const script = build({ ...s, config: { ...s.config, model: { ...s.config.model, alpha: 5 } } });
    expect(ids(script)).not.toContain('evaluation');
    expect(ids(script)).not.toContain('importance');
    expect(ids(script)).not.toContain('prediction');
  });

  test('không còn biến {{...}} hay khóa chưa dịch, hai ngôn ngữ, hai mức, cả bản ngắn', () => {
    for (const [t, lang] of [[vi, 'vi'], [en, 'en']] as const) {
      for (const level of ['explore', 'expert'] as const) {
        const script = build(state('naive-bayes'), level, t, lang, true);
        expect(allText(script)).not.toMatch(/\{\{|\}\}|lecture\./);
        const short = buildShortLecture(script, t, lang)!;
        expect(allText(short)).not.toMatch(/\{\{|\}\}|lecture\./);
        if (lang === 'vi') expect(short.scenes[2]!.lines[0]!.display).toContain('câu');
      }
    }
  });

  test('lời đọc tiếng Việt không còn chữ số, giọng máy không phải đánh vần', () => {
    for (const kind of ['naive-bayes', 'logistic'] as const) {
      const spoken = build(state(kind)).scenes.flatMap((s) => s.lines.map((l) => l.spoken));
      expect(spoken.filter((s) => /\d/.test(s))).toEqual([]);
      const words = Array.from(spoken.join(' ').matchAll(/[\p{L}\p{N}]+/gu), ([w]) => w).filter((w) => w.length > 1);
      expect(words.filter((w) => isSpelledOut(w))).toEqual([]);
      expect(phonemizeVi(spoken.join(' ')).length).toBeGreaterThan(10);
    }
  });

  test.each(['16:9', '9:16'] as const)('%s: vẽ được mọi cảnh, chữ riêng của văn bản', (aspect) => {
    const script = build(state('naive-bayes'));
    const timeline = buildTimeline(script, aspect);
    const { ctx, texts, badCoords } = fakeContext();
    const env = { t: vi, language: 'vi', layout: frameLayout(aspect), images: new Map() };
    for (const s of timeline.scenes) renderFrame(ctx, { script, timeline, time: s.start + (s.end - s.start) * 0.9, burnSubtitles: true }, env);
    expect(badCoords).toEqual([]);
    const drawn = texts.map((x) => x.text).join('\n');
    expect(drawn).not.toMatch(/lecture\.|\{\{/);
    expect(drawn).toContain('câu Kiểm tra đoán đúng');
    expect(drawn).toContain('Video bài giảng: dạy máy hiểu câu chữ');
  });
});
