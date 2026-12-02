import type { TFunction } from 'i18next';
import { findInsights, type Finding, type ScoredItem } from '@/core/ml/findings';
import { lectureFormat } from './lecture-format';
import { plainFirst } from './plain-language';
import { CREDITS_PAGE_SECONDS, creditPages, uniqueCredits, visualImageIds, type LectureImageRef, type LectureScene, type LectureScript, type NarrationLine } from './lecture-script';
import { OVERFIT_GAP, type ImageLectureInput } from './image-lecture-types';
import { K, lastMetrics, pickThumbs, scene, type Ctx } from './scene-context';
import { backgroundsScene, dataCheckScene, dataScene, pixelsScene, qualityScene } from './image-scenes-data';
import { embeddingScene, featuresScene, networkScene } from './image-scenes-represent';
import { camScene, learningStepScene, mistakesScene, prototypesScene } from './image-scenes-model';
import { newImageScene, oddImageScene, withNotes } from './image-scenes-use';

export type { ImageLectureInput, LectureDataChecks, LectureRun, LectureSampleImage } from './image-lecture-types';
export { IMAGE_SIDE, OVERFIT_GAP, PIXEL_PATCH, THUMBS_PER_CLASS } from './image-lecture-types';
export { pickThumbs } from './scene-context';

function confusionMatrix(items: readonly ScoredItem[], numClasses: number): number[][] {
  const matrix = Array.from({ length: numClasses }, () => new Array<number>(numClasses).fill(0));
  for (const { actual, predicted } of items) {
    const row = matrix[actual];
    if (row && predicted >= 0 && predicted < numClasses) row[predicted] = (row[predicted] ?? 0) + 1;
  }
  return matrix;
}

function titleScene(ctx: Ctx): LectureScene {
  const { f, input } = ctx;
  return scene(
    ctx,
    'title',
    [f.line(`${K}.title.intro`, { name: input.projectName, count: f.count(input.classNames.length), classes: f.list(input.classNames) }), f.line(`${K}.title.goal`)],
    // Ảnh đầu tiên của mỗi lớp (tối đa TITLE_IMAGES): mở đầu bằng ảnh thật của dự án.
    { kind: 'title', projectName: input.projectName, classNames: input.classNames, imageIds: ctx.thumbs.flatMap((t) => t.slice(0, 1)).slice(0, TITLE_IMAGES) },
  );
}

/** Số ảnh tối đa ở cảnh mở đầu (vừa một hàng trên khổ dọc). */
const TITLE_IMAGES = 4;
/** Bìa đầu video hiện ngần này giây: đủ đọc tên dự án, cũng là khung hình đầu trước khi bấm phát. */
export const COVER_SECONDS = 2.5;

/** Bìa đầu video: tên dự án, các lớp, ảnh thật, thương hiệu LUP Machine (không lời, không tiêu đề cảnh). */
function coverScene(ctx: Ctx): LectureScene {
  const { input } = ctx;
  const imageIds = ctx.thumbs.flatMap((t) => t.slice(0, 1)).slice(0, TITLE_IMAGES);
  return { ...scene(ctx, 'cover', [], { kind: 'cover', projectName: input.projectName, classNames: input.classNames, imageIds }), holdSeconds: COVER_SECONDS };
}

function trainingScene(ctx: Ctx): LectureScene {
  const { f, input, run } = ctx;
  const first = run.metrics[0];
  const last = lastMetrics(run);
  const isExpert = input.level === 'expert';
  const test = last?.testAccuracy ?? null;
  const train = last?.trainAccuracy ?? null;
  return scene(
    ctx,
    'training',
    [
      isExpert
        ? f.line(`${K}.training.setupExpert`, { number: f.count(run.number), epochs: f.count(run.options.epochs), lr: f.decimal(run.options.learningRate, 6) })
        : f.line(`${K}.training.setup`, { number: f.count(run.number), epochs: f.count(run.options.epochs) }),
      isExpert && first && last && f.line(last.trainLoss < first.trainLoss ? `${K}.training.loss` : `${K}.training.lossRose`, { from: f.decimal(first.trainLoss, 2), to: f.decimal(last.trainLoss, 2) }),
      train !== null && (test === null ? f.line(`${K}.training.trainOnly`, { train: f.percent(train) }) : f.line(`${K}.training.accuracy`, { train: f.percent(train), test: f.percent(test) })),
      train !== null && test !== null && train - test >= OVERFIT_GAP && f.line(`${K}.training.gap`, { gap: f.points(train - test) }),
      run.guess && f.line(`${K}.training.guess`, { guess: f.percent(run.guess.testAccuracy, 0) }),
    ],
    { kind: 'training', metrics: run.metrics, epochs: run.options.epochs },
  );
}

function findingLine(ctx: Ctx, finding: Finding): NarrationLine | null {
  const { f, input } = ctx;
  const name = (i: number) => input.classNames[i] ?? '';
  switch (finding.code) {
    case 'all-correct':
      return f.line(`${K}.evaluation.allCorrect`);
    case 'top-confusion':
      return f.line(`${K}.evaluation.topConfusion`, { count: f.count(finding.count), support: f.count(finding.support), actual: name(finding.actual), predicted: name(finding.predicted) });
    case 'weakest-class':
      return f.line(`${K}.evaluation.weakestClass`, { name: name(finding.classIndex), percent: f.percent(finding.recall, 0), other: name(finding.confusedWith) });
    case 'confident-mistakes':
      return f.line(`${K}.evaluation.confidentMistakes`, { count: f.count(finding.ids.length), percent: f.percent(finding.threshold, 0) });
    case 'small-set':
      return f.line(`${K}.evaluation.smallSet`, { total: f.count(finding.total), step: f.points(1 / finding.total) });
  }
}

function evaluationScene(ctx: Ctx): LectureScene | null {
  const { f, input, matrix, findings } = ctx;
  const items = input.evaluation?.items ?? [];
  if (items.length === 0) return null;
  const correct = items.filter((i) => i.actual === i.predicted).length;
  return scene(
    ctx,
    'evaluation',
    [f.line(`${K}.evaluation.result`, { total: f.count(items.length), correct: f.count(correct) }), ...findings.map((finding) => findingLine(ctx, finding))],
    { kind: 'evaluation', classNames: input.classNames, matrix, findings },
  );
}

function experimentsScene(ctx: Ctx): LectureScene | null {
  const { f, input, run } = ctx;
  if (input.runs.length < 2) return null;
  const scored = input.runs.map((r) => ({ number: r.number, testAccuracy: lastMetrics(r)?.testAccuracy ?? null }));
  const withTest = scored.filter((r): r is { number: number; testAccuracy: number } => r.testAccuracy !== null);
  const best = withTest.reduce<(typeof withTest)[number] | null>((b, r) => (!b || r.testAccuracy > b.testAccuracy ? r : b), null);
  const first = withTest[0];
  const last = withTest.at(-1);
  return scene(
    ctx,
    'experiments',
    [
      f.line(`${K}.experiments.count`, { count: f.count(input.runs.length) }),
      first && last && first !== last && f.line(`${K}.experiments.change`, { first: f.percent(first.testAccuracy), last: f.percent(last.testAccuracy) }),
      best && f.line(`${K}.experiments.best`, { best: f.percent(best.testAccuracy), number: f.count(best.number) }),
      input.includeStudentWriting && run.conclusion?.trim() && f.line(`${K}.experiments.conclusion`, { text: run.conclusion.trim() }),
    ],
    { kind: 'experiments', runs: scored },
  );
}

function limitsScene(ctx: Ctx): LectureScene {
  const { f, input } = ctx;
  const card = input.includeStudentWriting ? input.modelCard : null;
  // Thẻ lưu từ bản cũ có thể thiếu trường: đọc an toàn.
  const limitations = card?.limitations?.trim() ?? '';
  const misuse = card?.misuse?.trim() ?? '';
  return scene(
    ctx,
    'limits',
    [
      // Cảnh Ảnh lạ đã nói (bằng số đo) chuyện "chỉ biết các lớp đã học": không nhắc lại.
      !input.oddImage && f.line(`${K}.limits.closedSet`, { count: f.count(input.classNames.length) }),
      limitations && f.line(`${K}.limits.cardLimitations`, { text: limitations }),
      misuse && f.line(`${K}.limits.cardMisuse`, { text: misuse }),
      f.line(`${K}.limits.human`),
    ],
    { kind: 'limits', classNames: input.classNames },
  );
}

function summaryScene(ctx: Ctx): LectureScene {
  const { f, findings, run } = ctx;
  const test = lastMetrics(run)?.testAccuracy ?? null;
  const train = lastMetrics(run)?.trainAccuracy ?? null;
  const confusion = findings.find((x) => x.code === 'top-confusion');
  const name = (i: number) => ctx.input.classNames[i] ?? '';
  const score = test !== null ? { split: 'test' as const, accuracy: test } : train !== null ? { split: 'train' as const, accuracy: train } : null;
  return scene(
    ctx,
    'summary',
    [
      test !== null && f.line(`${K}.summary.result`, { test: f.percent(test) }),
      test === null && train !== null && f.line(`${K}.summary.resultTrain`, { train: f.percent(train) }),
      confusion
        ? f.line(`${K}.summary.improve`, { actual: name(confusion.actual), predicted: name(confusion.predicted) })
        : f.line(`${K}.summary.harder`),
      f.line(`${K}.summary.question`),
    ],
    { kind: 'summary', score, confusion: confusion ? { actual: name(confusion.actual), predicted: name(confusion.predicted) } : null },
  );
}

/** Ghi công các ảnh có giấy phép đã xuất hiện trong video (CC BY bắt buộc ghi tác giả, giấy phép, nguồn). */
function creditsScene(ctx: Ctx, used: readonly LectureImageRef[]): LectureScene | null {
  const credits = uniqueCredits(used.map((ref) => ref.credit));
  if (credits.length === 0) return null;
  // Nhiều tác giả thì chia trang, mỗi trang đủ thời gian đọc: không tác giả nào bị cắt khỏi khung.
  const holdSeconds = creditPages(credits.length) * CREDITS_PAGE_SECONDS;
  return { ...scene(ctx, 'credits', [], { kind: 'credits', credits }), holdSeconds };
}

/** Cảnh kết không có lời: chỉ hình (dòng chữ LUP Machine), hiện một khoảng cố định ở cuối video. */
function outroScene(ctx: Ctx): LectureScene {
  return scene(ctx, 'outro', [], { kind: 'outro' });
}

/** Dựng kịch bản bài giảng từ dữ liệu thật của một dự án ảnh. Trả null khi chưa huấn luyện lần nào. */
export function buildImageLecture(t: TFunction, language: string, input: ImageLectureInput): LectureScript | null {
  const run = input.runs.at(-1);
  if (!run) return null;
  const items = input.evaluation?.items ?? [];
  const thumbs = pickThumbs(input.images, input.classNames.length);
  // Khám phá: câu dễ hiểu, ví dụ gần gũi, lời đọc làm tròn số; Chuyên gia giữ thuật ngữ và số chính xác.
  const isPlain = input.level === 'explore';
  const tt = isPlain ? plainFirst(t) : t;
  const ctx: Ctx = {
    t: tt,
    f: lectureFormat(tt, language, { plainSpeech: isPlain }),
    input,
    run,
    findings: findInsights(items, input.classNames.length),
    matrix: confusionMatrix(items, input.classNames.length),
    thumbs,
    featured: thumbs.flat()[0] ?? null,
  };
  // Đúng thứ tự 6 bước của Studio: 1 Dữ liệu, 2 Kiểm tra, 3 Biểu diễn, 4 Huấn luyện, 5 Đánh giá, 6 Sử dụng.
  const steps = [
    coverScene(ctx),
    titleScene(ctx),
    dataScene(ctx),
    pixelsScene(ctx),
    qualityScene(ctx),
    dataCheckScene(ctx),
    backgroundsScene(ctx),
    networkScene(ctx),
    featuresScene(ctx),
    embeddingScene(ctx),
    trainingScene(ctx),
    learningStepScene(ctx),
    prototypesScene(ctx),
    experimentsScene(ctx),
    evaluationScene(ctx),
    mistakesScene(ctx),
    camScene(ctx),
    newImageScene(ctx),
    oddImageScene(ctx),
    limitsScene(ctx),
    summaryScene(ctx),
  ].filter((s): s is LectureScene => s !== null);
  const body = withNotes(ctx, steps);
  const creditOf = new Map(input.images.map((img) => [img.id, img.credit]));
  const usedIds = [...new Set(body.flatMap((s) => visualImageIds(s.visual)))];
  const images: LectureImageRef[] = usedIds.map((id) => ({ id, credit: creditOf.get(id) ?? null }));
  const scenes = [...body, creditsScene(ctx, images), outroScene(ctx)].filter((s): s is LectureScene => s !== null);
  return { language, level: input.level, scenes, images };
}
