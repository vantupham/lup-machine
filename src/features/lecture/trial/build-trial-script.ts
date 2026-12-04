/**
 * Kịch bản video bài giảng cho dự án huấn luyện tức thì (âm thanh, tư thế, văn bản, bảng số):
 * cùng 6 bước như video dự án ảnh, dựng từ nhật ký thí nghiệm và mô hình đang mở.
 * Câu chữ ở `lecture.trial.*`; câu riêng của từng loại dự án dùng hậu tố `_<loại>` (i18next context).
 */
import type { TFunction } from 'i18next';
import { findInsights, type Finding, type ScoredItem } from '@/core/ml/findings';
import { lectureFormat, type LectureFormat, type LineVars } from '../lecture-format';
import { confidenceDigits, type LectureScene, type LectureScript, type LectureStep, type NarrationLine, type SceneId, type SceneVisual } from '../lecture-script';
import { STEP_OF } from '../scene-context';
import { OVERFIT_GAP } from '../image-lecture-types';
import { insertNotes, shortNote } from '../image-scenes-use';
import { COVER_SECONDS } from '../build-image-script';
import { IMPORTANCE_ITEMS, type TrialEvaluation, type TrialLectureInput, type TrialRun } from './trial-lecture-types';

const K = 'lecture.trial';

type MaybeLine = NarrationLine | null | undefined | false | '';

interface Ctx {
  readonly t: TFunction;
  readonly f: LectureFormat;
  readonly input: TrialLectureInput;
  readonly run: TrialRun;
  /** Biến chung của mọi câu: loại dự án (chọn câu riêng) và tên gọi một mẫu ("dòng", "câu"…). */
  readonly common: LineVars;
  readonly findings: readonly Finding[];
}

function line(ctx: Ctx, key: string, vars: LineVars = {}): NarrationLine {
  return ctx.f.line(`${K}.${key}`, { ...ctx.common, ...vars });
}

function scene(ctx: Ctx, id: SceneId, lines: readonly MaybeLine[], visual: SceneVisual): LectureScene {
  return {
    id,
    title: ctx.t(`${K}.titles.${id}`, { context: ctx.input.subject }),
    step: STEP_OF[id],
    lines: lines.filter((l): l is NarrationLine => Boolean(l)),
    visual,
  };
}

function confusionMatrix(items: readonly ScoredItem[], numClasses: number): number[][] {
  const matrix = Array.from({ length: numClasses }, () => new Array<number>(numClasses).fill(0));
  for (const { actual, predicted } of items) {
    const row = matrix[actual];
    if (row && predicted >= 0 && predicted < numClasses) row[predicted] = (row[predicted] ?? 0) + 1;
  }
  return matrix;
}

const isRegression = (ctx: Ctx) => ctx.input.task === 'regression';
const classItems = (e: TrialEvaluation | null) => (e?.task === 'classification' ? e.items : []);

/** Cảnh tiêu đề: với hồi quy, "lớp" là cột đáp án máy cần dự đoán. */
function headline(ctx: Ctx): readonly string[] {
  return isRegression(ctx) ? [ctx.input.target ?? ''] : ctx.input.classNames;
}

function coverScene(ctx: Ctx): LectureScene {
  const { input } = ctx;
  return { ...scene(ctx, 'cover', [], { kind: 'cover', projectName: input.projectName, classNames: headline(ctx), imageIds: [] }), holdSeconds: COVER_SECONDS };
}

function titleScene(ctx: Ctx): LectureScene {
  const { f, input } = ctx;
  const intro = isRegression(ctx)
    ? line(ctx, 'title.introRegression', { name: input.projectName, target: input.target ?? '' })
    : line(ctx, 'title.intro', { name: input.projectName, count: f.count(input.classNames.length), classes: f.list(input.classNames) });
  return scene(ctx, 'title', [intro, line(ctx, 'title.goal')], { kind: 'title', projectName: input.projectName, classNames: headline(ctx) });
}

function dataScene(ctx: Ctx): LectureScene {
  const { f, input } = ctx;
  const train = input.counts.reduce((s, c) => s + c.train, 0);
  const test = input.counts.reduce((s, c) => s + c.test, 0);
  const perClass = !isRegression(ctx) && input.counts.length <= 4;
  return scene(
    ctx,
    'data',
    [
      line(ctx, 'data.total', { total: f.count(train + test), train: f.count(train), test: f.count(test) }),
      ...(perClass ? input.counts.map((c) => line(ctx, 'data.perClass', { name: c.name, train: f.count(c.train), test: f.count(c.test) })) : []),
      test === 0 ? line(ctx, 'data.noTest') : line(ctx, 'data.why'),
    ],
    { kind: 'data', classes: input.counts, thumbs: [] },
  );
}

function sampleScene(ctx: Ctx): LectureScene | null {
  const { f, input } = ctx;
  if (!input.sample) return null;
  return scene(
    ctx,
    'sample',
    [line(ctx, 'sample.lead', { features: f.list(input.sample.features), count: f.count(input.sample.features.length), target: input.target ?? '' }), line(ctx, 'sample.target', { target: input.target ?? '' })],
    { kind: 'sample', show: input.sample.show },
  );
}

function qualityScene(ctx: Ctx): LectureScene {
  const { f, input } = ctx;
  const test = input.counts.reduce((s, c) => s + c.test, 0);
  const rows = [
    ...input.problems.map((text) => ({ ok: false, text })),
    ...(input.problems.length === 0 ? [{ ok: true, text: ctx.t(`${K}.quality.none`, ctx.common) }] : []),
    { ok: test > 0, text: ctx.t(test > 0 ? `${K}.quality.hasTest` : `${K}.quality.noTest`, ctx.common) },
  ];
  return scene(
    ctx,
    'quality',
    [
      line(ctx, 'quality.lead'),
      input.problems.length === 0 ? line(ctx, 'quality.allOk') : line(ctx, 'quality.problems', { count: f.count(input.problems.length) }),
      input.problems[0] !== undefined && f.line(`${K}.quality.first`, { text: input.problems[0] }),
    ],
    { kind: 'quality', rows },
  );
}

function vectorScene(ctx: Ctx): LectureScene | null {
  const { f, input } = ctx;
  if (!input.vector) return null;
  return scene(
    ctx,
    'vector',
    [line(ctx, 'vector.lead', { total: f.count(input.vector.total) }), input.level === 'expert' && line(ctx, 'vector.how')],
    { kind: 'vector', ...input.vector },
  );
}

function score(ctx: Ctx, value: number | null) {
  return ctx.run.metric === 'accuracy' ? ctx.f.percent(value ?? Number.NaN) : ctx.f.decimal(value ?? Number.NaN, 2);
}

function trialsScene(ctx: Ctx): LectureScene {
  const { f, input, run } = ctx;
  const isAccuracy = run.metric === 'accuracy';
  const suffix = isAccuracy ? '' : 'R2';
  const withTest = input.runs.filter((r): r is TrialRun & { test: number } => r.test !== null);
  const best = withTest.reduce<(TrialRun & { test: number }) | null>((b, r) => (!b || r.test > b.test ? r : b), null);
  return scene(
    ctx,
    'trials',
    [
      line(ctx, 'trials.setup', { number: f.count(run.number), model: run.model }),
      input.level === 'expert' && run.detail && line(ctx, 'trials.detail', { detail: run.detail }),
      run.train !== null &&
        (run.test === null ? line(ctx, `trials.trainOnly${suffix}`, { train: score(ctx, run.train) }) : line(ctx, `trials.scores${suffix}`, { train: score(ctx, run.train), test: score(ctx, run.test) })),
      isAccuracy && run.train !== null && run.test !== null && run.train - run.test >= OVERFIT_GAP && line(ctx, 'trials.gap', { gap: f.points(run.train - run.test) }),
      isAccuracy && run.guess !== null && line(ctx, 'trials.guess', { guess: f.percent(run.guess, 0) }),
      input.runs.length > 1 && line(ctx, 'trials.count', { count: f.count(input.runs.length) }),
      input.runs.length > 1 && best && best !== run && line(ctx, `trials.best${suffix}`, { best: score(ctx, best.test), number: f.count(best.number) }),
      input.includeStudentWriting && run.conclusion?.trim() && line(ctx, 'trials.conclusion', { text: shortNote(run.conclusion) }),
    ],
    { kind: 'trials', metric: run.metric, model: run.model, runs: input.runs.map((r) => ({ number: r.number, train: r.train, test: r.test })) },
  );
}

function findingLine(ctx: Ctx, finding: Finding): NarrationLine {
  const { f, input } = ctx;
  const name = (i: number) => input.classNames[i] ?? '';
  switch (finding.code) {
    case 'all-correct':
      return line(ctx, 'evaluation.allCorrect');
    case 'top-confusion':
      return line(ctx, 'evaluation.topConfusion', { count: f.count(finding.count), support: f.count(finding.support), actual: name(finding.actual), predicted: name(finding.predicted) });
    case 'weakest-class':
      return line(ctx, 'evaluation.weakestClass', { name: name(finding.classIndex), percent: f.percent(finding.recall, 0), other: name(finding.confusedWith) });
    case 'confident-mistakes':
      return line(ctx, 'evaluation.confidentMistakes', { count: f.count(finding.ids.length), percent: f.percent(finding.threshold, 0) });
    case 'small-set':
      return line(ctx, 'evaluation.smallSet', { total: f.count(finding.total), step: f.points(1 / finding.total) });
  }
}

function evaluationScene(ctx: Ctx): LectureScene | null {
  const { f, input, findings } = ctx;
  const items = classItems(input.evaluation);
  if (items.length === 0) return null;
  const correct = items.filter((i) => i.actual === i.predicted).length;
  return scene(
    ctx,
    'evaluation',
    [line(ctx, 'evaluation.result', { total: f.count(items.length), correct: f.count(correct) }), ...findings.map((finding) => findingLine(ctx, finding))],
    { kind: 'evaluation', classNames: input.classNames, matrix: confusionMatrix(items, input.classNames.length), findings },
  );
}

function regressionScene(ctx: Ctx): LectureScene | null {
  const { f, input } = ctx;
  const e = input.evaluation;
  if (e?.task !== 'regression' || e.points.length === 0) return null;
  const target = input.target ?? '';
  return scene(
    ctx,
    'regression',
    [
      line(ctx, 'regression.lead', { target }),
      e.r2 !== null && line(ctx, 'regression.r2', { r2: f.decimal(e.r2, 2) }),
      e.r2 !== null && line(ctx, e.r2 >= 0.5 ? 'regression.good' : e.r2 >= 0 ? 'regression.weak' : 'regression.worse'),
      e.mae !== null && line(ctx, 'regression.mae', { mae: f.decimal(e.mae, 2), target }),
    ],
    { kind: 'regression', target, points: e.points, r2: e.r2 },
  );
}

function importanceScene(ctx: Ctx): LectureScene | null {
  const { input } = ctx;
  const items = [...(input.importance?.items ?? [])].filter((i) => Number.isFinite(i.value) && i.value > 0).sort((a, b) => b.value - a.value).slice(0, IMPORTANCE_ITEMS);
  const first = items[0];
  if (!input.importance || !first) return null;
  return scene(
    ctx,
    'importance',
    [
      line(ctx, 'importance.top', { name: first.label }),
      items[1] && line(ctx, 'importance.next', { name: items[1].label }),
      input.level === 'expert' ? line(ctx, input.importance.method === 'tree' ? 'importance.howTree' : input.importance.method === 'words' ? 'importance.howWords' : 'importance.howWeights') : line(ctx, 'importance.plain'),
    ],
    { kind: 'importance', items },
  );
}

const argmax = (values: readonly number[]) => values.reduce((best, v, i) => (v > (values[best] ?? -Infinity) ? i : best), 0);

function predictionScene(ctx: Ctx): LectureScene | null {
  const { f, input } = ctx;
  const p = input.prediction;
  if (!p) return null;
  const { result } = p;
  let lines: MaybeLine[];
  if (result.task === 'classification') {
    const predicted = argmax(result.probabilities);
    const vars = { predicted: result.classNames[predicted] ?? '', actual: result.classNames[result.actual] ?? '', percent: f.percent(result.probabilities[predicted] ?? 0, confidenceDigits(result.probabilities[predicted] ?? 0)) };
    lines = [line(ctx, 'prediction.lead', { actual: vars.actual }), line(ctx, predicted === result.actual ? 'prediction.right' : 'prediction.wrong', vars), input.level === 'expert' && line(ctx, 'prediction.how')];
  } else {
    lines = [
      line(ctx, 'prediction.leadRegression', { target: result.target }),
      line(ctx, 'prediction.value', { predicted: f.decimal(result.predicted, 2), actual: f.decimal(result.actual, 2), target: result.target }),
    ];
  }
  return scene(ctx, 'prediction', lines, { kind: 'prediction', ...p });
}

function limitsScene(ctx: Ctx): LectureScene {
  const { f, input } = ctx;
  const card = input.includeStudentWriting ? input.modelCard : null;
  const limitations = card?.limitations?.trim() ?? '';
  const misuse = card?.misuse?.trim() ?? '';
  return scene(
    ctx,
    'limits',
    [
      isRegression(ctx) ? line(ctx, 'limits.range', { target: input.target ?? '' }) : line(ctx, 'limits.closedSet', { count: f.count(input.classNames.length) }),
      limitations && line(ctx, 'limits.cardLimitations', { text: limitations }),
      misuse && line(ctx, 'limits.cardMisuse', { text: misuse }),
      line(ctx, 'limits.human'),
    ],
    { kind: 'limits', classNames: headline(ctx) },
  );
}

function summaryScene(ctx: Ctx): LectureScene {
  const { run, findings, input } = ctx;
  const name = (i: number) => input.classNames[i] ?? '';
  const confusion = findings.find((x) => x.code === 'top-confusion');
  const metric = run.metric === 'r2' ? { metric: 'r2' as const } : {};
  const result =
    run.test !== null ? { split: 'test' as const, accuracy: run.test, ...metric } : run.train !== null ? { split: 'train' as const, accuracy: run.train, ...metric } : null;
  const suffix = run.metric === 'r2' ? 'R2' : '';
  return scene(
    ctx,
    'summary',
    [
      run.test !== null && line(ctx, `summary.result${suffix}`, { test: score(ctx, run.test) }),
      run.test === null && run.train !== null && line(ctx, `summary.resultTrain${suffix}`, { train: score(ctx, run.train) }),
      confusion ? line(ctx, 'summary.improve', { actual: name(confusion.actual), predicted: name(confusion.predicted) }) : line(ctx, 'summary.harder'),
      line(ctx, 'summary.question'),
    ],
    { kind: 'summary', score: result, confusion: confusion ? { actual: name(confusion.actual), predicted: name(confusion.predicted) } : null },
  );
}

function notesScene(ctx: Ctx, step: LectureStep, text: string): LectureScene {
  const shown = shortNote(text);
  return scene(ctx, `notes-${step}` as SceneId, [line(ctx, 'notes.lead', { text: shown })], { kind: 'notes', step, text: shown });
}

/** Dựng kịch bản từ nhật ký thí nghiệm và mô hình đang mở. Null khi chưa huấn luyện lần nào. */
export function buildTrialLecture(t: TFunction, language: string, input: TrialLectureInput): LectureScript | null {
  const run = input.runs.at(-1);
  if (!run) return null;
  const f = lectureFormat(t, language, { plainSpeech: input.level === 'explore' });
  const items = classItems(input.evaluation);
  const ctx: Ctx = {
    t,
    f,
    input,
    run,
    common: { context: input.subject, unit: t(`${K}.unit`, { context: input.subject }), rsq: f.term('R²', 'e rờ bình phương') },
    findings: items.length > 0 ? findInsights(items, input.classNames.length) : [],
  };
  const steps = [
    coverScene(ctx),
    titleScene(ctx),
    dataScene(ctx),
    sampleScene(ctx),
    qualityScene(ctx),
    vectorScene(ctx),
    trialsScene(ctx),
    evaluationScene(ctx),
    regressionScene(ctx),
    importanceScene(ctx),
    predictionScene(ctx),
    limitsScene(ctx),
    summaryScene(ctx),
  ].filter((s): s is LectureScene => s !== null);
  const body = input.includeStudentWriting ? insertNotes(steps, input.notes, (step, text) => notesScene(ctx, step, text)) : steps;
  const outro = scene(ctx, 'outro', [], { kind: 'outro' });
  return { language, level: input.level, subject: input.subject, scenes: [...body, outro], images: [] };
}
