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

function hook(full: LectureScript, t: TFunction, f: LectureFormat): LectureScene | null {
  const title = find(full, 'title');
  return title && scene(title.scene, t(`${K}.titles.hook`), [f.line(`${K}.hook`, { classes: f.list(title.visual.classNames) })]);
}

function learn(full: LectureScript, t: TFunction, f: LectureFormat): LectureScene | null {
  const data = find(full, 'data');
  if (!data) return null;
  const train = data.visual.classes.reduce((s, c) => s + c.train, 0);
  const test = data.visual.classes.reduce((s, c) => s + c.test, 0);
  const line = test > 0 ? f.line(`${K}.learn`, { train: f.count(train), test: f.count(test) }) : f.line(`${K}.learnNoTest`, { train: f.count(train) });
  return scene(data.scene, t(`${K}.titles.learn`), [line]);
}

/** Máy nhìn thấy gì: chiếc lá thành lưới ô màu (cảnh dễ "wow" nhất cho người chưa biết gì về AI). */
function pixels(full: LectureScript, t: TFunction, f: LectureFormat): LectureScene | null {
  const grid = find(full, 'pixels');
  return grid && scene(grid.scene, t(`${K}.titles.pixels`), [f.line(`${K}.pixels`)]);
}

function score(full: LectureScript, t: TFunction, f: LectureFormat): LectureScene | null {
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
  const moments = [hook, learn, pixels, score, look, trick, callToAction]
    .map((build) => build(full, t, f))
    .filter((s): s is LectureScene => s !== null);
  if (moments.length === 0) return null;
  const scenes = [cover(full), ...moments].filter((s): s is LectureScene => s !== null);
  const used = new Set(scenes.flatMap((s) => visualImageIds(s.visual)));
  return { ...full, format: 'short', scenes, images: full.images.filter((ref) => used.has(ref.id)) };
}
