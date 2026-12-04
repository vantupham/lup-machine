/**
 * Bản ngắn (dưới 1 phút, khổ dọc) để đăng mạng xã hội: dựng lại từ kịch bản đầy đủ, giữ số liệu thật của dự án,
 * chỉ lấy vài khoảnh khắc đáng xem nhất và nói với người xem bằng "các bạn":
 * câu hỏi mở đầu → học từ bao nhiêu ảnh → máy nhìn thấy gì → điểm (có "học vẹt" không) → máy nhìn nhầm ở đâu → ảnh xám đánh lừa → mời tự thử.
 * Ghi công ảnh vẫn hiện trên từng khung có ảnh (và đầy đủ trong phần mô tả khi đăng).
 */
import type { TFunction } from 'i18next';
import { OVERFIT_GAP } from './image-lecture-types';
import { lectureFormat, type LectureFormat } from './lecture-format';
import { visualImageIds, type LectureScene, type LectureScript, type NarrationLine, type SceneVisual } from './lecture-script';

const K = 'lecture.short';

type Visual<T extends SceneVisual['kind']> = Extract<SceneVisual, { kind: T }>;

function find<T extends SceneVisual['kind']>(script: LectureScript, kind: T): { readonly scene: LectureScene; readonly visual: Visual<T> } | null {
  const scene = script.scenes.find((s) => s.visual.kind === kind);
  return scene ? { scene, visual: scene.visual as Visual<T> } : null;
}

/** Cảnh của bản ngắn: giữ hình của cảnh gốc, thay tiêu đề và lời (bỏ thời lượng cố định của cảnh không lời). */
function scene(from: LectureScene, title: string, lines: readonly NarrationLine[]): LectureScene {
  return { id: from.id, step: from.step, visual: from.visual, title, lines };
}

/** Dự án không phải ảnh: chọn câu riêng (hậu tố _<loại>) và tên gọi một mẫu ("dòng", "câu"…). */
function subjectVars(full: LectureScript, t: TFunction): { readonly context?: string; readonly unit?: string } {
  return full.subject ? { context: full.subject, unit: t('lecture.trial.unit', { context: full.subject }) } : {};
}

const isRegression = (full: LectureScript) => find(full, 'trials')?.visual.metric === 'r2';

function hook(full: LectureScript, t: TFunction, f: LectureFormat): LectureScene | null {
  const title = find(full, 'title');
  if (!title) return null;
  const line = isRegression(full)
    ? f.line(`${K}.hookRegression`, { target: title.visual.classNames[0] ?? '' })
    : f.line(`${K}.hook`, { classes: f.list(title.visual.classNames) });
  return scene(title.scene, t(`${K}.titles.hook`), [line]);
}

function learn(full: LectureScript, t: TFunction, f: LectureFormat): LectureScene | null {
  const data = find(full, 'data');
  if (!data) return null;
  const train = data.visual.classes.reduce((s, c) => s + c.train, 0);
  const test = data.visual.classes.reduce((s, c) => s + c.test, 0);
  const vars = subjectVars(full, t);
  const line = test > 0 ? f.line(`${K}.learn`, { ...vars, train: f.count(train), test: f.count(test) }) : f.line(`${K}.learnNoTest`, { ...vars, train: f.count(train) });
  return scene(data.scene, t(`${K}.titles.learn`), [line]);
}

/** Máy nhìn thấy gì: chiếc lá thành lưới ô màu (cảnh dễ "wow" nhất cho người chưa biết gì về AI). */
function pixels(full: LectureScript, t: TFunction, f: LectureFormat): LectureScene | null {
  const grid = find(full, 'pixels');
  return grid && scene(grid.scene, t(`${K}.titles.pixels`), [f.line(`${K}.pixels`)]);
}

/** Điểm của dự án huấn luyện tức thì: lần chạy cuối trong nhật ký (độ chính xác hoặc R²). */
function trialScore(full: LectureScript, t: TFunction, f: LectureFormat): LectureScene | null {
  const trials = find(full, 'trials');
  const last = trials?.visual.runs.at(-1);
  if (!trials || !last || last.train === null) return null;
  const vars = subjectVars(full, t);
  let lines: (NarrationLine | false)[];
  if (trials.visual.metric === 'r2') {
    const rsq = f.term('R²', 'e rờ bình phương');
    lines = [last.test === null ? f.line(`${K}.scoreR2Train`, { rsq, train: f.decimal(last.train, 2) }) : f.line(`${K}.scoreR2`, { rsq, test: f.decimal(last.test, 2) })];
  } else {
    lines =
      last.test === null
        ? [f.line(`${K}.scoreTrain`, { ...vars, train: f.percent(last.train) })]
        : [f.line(`${K}.score`, { ...vars, train: f.percent(last.train), test: f.percent(last.test) }), last.train - last.test >= OVERFIT_GAP && f.line(`${K}.parrot`)];
  }
  return scene(trials.scene, t(`${K}.titles.score`), lines.filter((l): l is NarrationLine => Boolean(l)));
}

/** Thử với một mẫu mới (dự án không phải ảnh): máy đoán gì, đúng hay sai. */
function tryNew(full: LectureScript, t: TFunction, f: LectureFormat): LectureScene | null {
  const prediction = find(full, 'prediction');
  if (!prediction) return null;
  const vars = subjectVars(full, t);
  const { result } = prediction.visual;
  if (result.task === 'regression') {
    return scene(prediction.scene, t(`${K}.titles.use`), [f.line(`${K}.useValue`, { ...vars, predicted: f.decimal(result.predicted, 2), actual: f.decimal(result.actual, 2) })]);
  }
  const best = result.probabilities.indexOf(Math.max(...result.probabilities));
  const names = { ...vars, predicted: result.classNames[best] ?? '', actual: result.classNames[result.actual] ?? '' };
  return scene(prediction.scene, t(`${K}.titles.use`), [f.line(best === result.actual ? `${K}.useRight` : `${K}.useWrong`, names)]);
}

function score(full: LectureScript, t: TFunction, f: LectureFormat): LectureScene | null {
  if (full.subject) return trialScore(full, t, f);
  const training = find(full, 'training');
  const last = training?.visual.metrics.at(-1);
  if (!training || !last) return null;
  const test = last.testAccuracy;
  const lines =
    test === null
      ? [f.line(`${K}.scoreTrain`, { train: f.percent(last.trainAccuracy) })]
      : [f.line(`${K}.score`, { train: f.percent(last.trainAccuracy), test: f.percent(test) }), last.trainAccuracy - test >= OVERFIT_GAP && f.line(`${K}.parrot`)];
  return scene(training.scene, t(`${K}.titles.score`), lines.filter((l): l is NarrationLine => Boolean(l)));
}

/** Máy nhìn nhầm ở đâu: ưu tiên bản đồ CAM của một ảnh đoán sai, không có thì ảnh đoán sai tin nhất. */
function look(full: LectureScript, t: TFunction, f: LectureFormat): LectureScene | null {
  const cam = find(full, 'cam');
  if (cam && cam.visual.actual !== cam.visual.predicted) {
    const { classNames, actual, predicted } = cam.visual;
    return scene(cam.scene, t(`${K}.titles.look`), [f.line(`${K}.look`, { actual: classNames[actual] ?? '', predicted: classNames[predicted] ?? '' })]);
  }
  const mistakes = find(full, 'mistakes');
  const top = mistakes?.visual.items[0];
  if (!mistakes || !top) return null;
  const { classNames } = mistakes.visual;
  return scene(mistakes.scene, t(`${K}.titles.look`), [f.line(`${K}.mistake`, { actual: classNames[top.actual] ?? '', predicted: classNames[top.predicted] ?? '' })]);
}

function trick(full: LectureScript, t: TFunction, f: LectureFormat): LectureScene | null {
  const odd = find(full, 'odd-image');
  if (!odd || odd.visual.probabilities.length === 0) return null;
  const best = odd.visual.probabilities.indexOf(Math.max(...odd.visual.probabilities));
  return scene(odd.scene, t(`${K}.titles.trick`), [f.line(`${K}.trick`, { predicted: odd.visual.classNames[best] ?? '' }), f.line(`${K}.trickWhy`)]);
}

function callToAction(full: LectureScript, t: TFunction, f: LectureFormat): LectureScene | null {
  const outro = find(full, 'outro');
  // Phụ đề karaoke đọc lời mời; khung chỉ còn link + mã QR, đặt trên vùng phụ đề để không bị che.
  return outro && { ...scene(outro.scene, t(`${K}.titles.cta`), [f.line(`${K}.cta`)]), visual: { kind: 'outro', captionSafe: true } };
}

/** Bìa đầu video giữ nguyên ở bản ngắn (khung đầu tiên người xem thấy trên mạng xã hội). */
function cover(full: LectureScript): LectureScene | null {
  return full.scenes.find((s) => s.visual.kind === 'cover') ?? null;
}

/** Bản ngắn từ kịch bản đầy đủ; null khi chưa có kịch bản. Không có cảnh nào cần thiếu dữ liệu thì bỏ cảnh đó. */
export function buildShortLecture(full: LectureScript | null, t: TFunction, language: string): LectureScript | null {
  if (!full) return null;
  const f = lectureFormat(t, language, { plainSpeech: true });
  const moments = [hook, learn, pixels, score, look, tryNew, trick, callToAction]
    .map((build) => build(full, t, f))
    .filter((s): s is LectureScene => s !== null);
  if (moments.length === 0) return null;
  const scenes = [cover(full), ...moments].filter((s): s is LectureScene => s !== null);
  const used = new Set(scenes.flatMap((s) => visualImageIds(s.visual)));
  return { ...full, format: 'short', scenes, images: full.images.filter((ref) => used.has(ref.id)) };
}
