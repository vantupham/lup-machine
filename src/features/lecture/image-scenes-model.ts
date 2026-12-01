/** Cảnh Bước 4 (Huấn luyện) và Bước 5 (Đánh giá) dựng từ mô hình thật: một bước học, ảnh tiêu biểu, ảnh sai, CAM. */
import { FEATURE_DIM } from '@/core/ml/feature-model';
import { confidenceDigits, type LectureScene } from './lecture-script';
import { MISTAKE_EXAMPLES } from './image-lecture-types';
import { K, scene, type Ctx } from './scene-context';

/** Bước 4 (Chuyên gia): một bước học thật — xác suất và sai số của một ảnh trước / sau một lần chỉnh. */
export function learningStepScene(ctx: Ctx): LectureScene | null {
  const { f, input, run } = ctx;
  const step = input.learningStep;
  if (!step || input.level !== 'expert') return null;
  const name = input.classNames[step.label] ?? '';
  const isBetter = step.lossAfter < step.lossBefore;
  return scene(
    ctx,
    'learning-step',
    [
      f.line(`${K}.learningStep.before`, { batch: f.count(step.batchSize), name, before: f.percent(step.before[step.label] ?? 0), loss: f.decimal(step.lossBefore, 2) }),
      f.line(isBetter ? `${K}.learningStep.after` : `${K}.learningStep.afterOdd`, { after: f.percent(step.after[step.label] ?? 0), loss: f.decimal(step.lossAfter, 2) }),
      f.line(`${K}.learningStep.repeat`, { epochs: f.count(run.options.epochs) }),
    ],
    { kind: 'learning-step', imageId: step.imageId, label: step.label, classNames: input.classNames, before: step.before, after: step.after, lossBefore: step.lossBefore, lossAfter: step.lossAfter, batchSize: step.batchSize },
  );
}

/** Bước 4: mỗi lớp vài ảnh Huấn luyện mô hình cuối chấm điểm cao nhất cho chính lớp đó. */
export function prototypesScene(ctx: Ctx): LectureScene | null {
  const { f, input } = ctx;
  const images = input.prototypes;
  if (!images || images.every((ids) => ids.length === 0)) return null;
  return scene(ctx, 'prototypes', [f.line(`${K}.prototypes.lead`), f.line(`${K}.prototypes.meaning`)], { kind: 'prototypes', classNames: input.classNames, images });
}

/** Bước 5: ảnh Kiểm tra máy đoán sai thật, tin cậy cao nhất trước. */
export function mistakesScene(ctx: Ctx): LectureScene | null {
  const { f, input } = ctx;
  const wrong = (input.evaluation?.items ?? []).filter((i) => i.actual !== i.predicted).sort((a, b) => b.confidence - a.confidence || a.id.localeCompare(b.id));
  const top = wrong[0];
  if (!top) return null;
  const name = (i: number) => input.classNames[i] ?? '';
  return scene(
    ctx,
    'mistakes',
    [
      f.line(`${K}.mistakes.count`, { count: f.count(wrong.length) }),
      f.line(`${K}.mistakes.top`, { actual: name(top.actual), predicted: name(top.predicted), percent: f.percent(top.confidence, confidenceDigits(top.confidence)) }),
    ],
    {
      kind: 'mistakes',
      classNames: input.classNames,
      items: wrong.slice(0, MISTAKE_EXAMPLES).map((i) => ({ imageId: i.id, actual: i.actual, predicted: i.predicted, confidence: i.confidence })),
    },
  );
}

/** Bước 5: bản đồ CAM — vùng ảnh đẩy máy về phía lớp nó đoán. */
export function camScene(ctx: Ctx): LectureScene | null {
  const { f, input } = ctx;
  const cam = input.cam;
  if (!cam) return null;
  const name = (i: number) => input.classNames[i] ?? '';
  const isMistake = cam.actual !== cam.predicted;
  return scene(
    ctx,
    'cam',
    [
      f.line(`${K}.cam.lead`, { predicted: name(cam.predicted) }),
      isMistake
        ? f.line(`${K}.cam.mistake`, { actual: name(cam.actual) })
        : f.line(`${K}.cam.correct`, { actual: name(cam.actual), percent: f.percent(cam.confidence, confidenceDigits(cam.confidence)) }),
      input.level === 'expert' && f.line(`${K}.cam.how`, { dim: f.count(FEATURE_DIM), predicted: name(cam.predicted) }),
    ],
    { kind: 'cam', imageId: cam.imageId, classNames: input.classNames, actual: cam.actual, predicted: cam.predicted, confidence: cam.confidence, map: cam.map, side: cam.side },
  );
}
