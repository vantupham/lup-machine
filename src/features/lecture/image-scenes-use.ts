/** Cảnh Bước 6 (Sử dụng) và cảnh ghi chép của học sinh theo từng bước. */
import { confidenceDigits, type LectureScene, type LectureStep, type SceneId } from './lecture-script';
import { NOTE_VIDEO_MAX_CHARS } from './image-lecture-types';
import { K, scene, type Ctx } from './scene-context';

const argmax = (values: readonly number[]) => values.reduce((best, v, i) => (v > (values[best] ?? -Infinity) ? i : best), 0);

/** Bước 6: một ảnh Kiểm tra máy chưa từng học, đưa qua mô hình thật. */
export function newImageScene(ctx: Ctx): LectureScene | null {
  const { f, input } = ctx;
  const image = input.newImage;
  if (!image) return null;
  const predicted = argmax(image.probabilities);
  const confidence = image.probabilities[predicted] ?? 0;
  const names = { actual: input.classNames[image.actual] ?? '', predicted: input.classNames[predicted] ?? '', percent: f.percent(confidence, confidenceDigits(confidence)) };
  return scene(
    ctx,
    'new-image',
    [
      f.line(`${K}.newImage.lead`, names),
      f.line(predicted === image.actual ? `${K}.newImage.right` : `${K}.newImage.wrong`, names),
      input.level === 'expert' && f.line(`${K}.newImage.how`),
    ],
    { kind: 'new-image', imageId: image.imageId, classNames: input.classNames, actual: image.actual, probabilities: image.probabilities },
  );
}

/** Bước 6: ảnh lạ toàn màu xám — đo thật, máy vẫn chọn một trong các lớp đã học. */
export function oddImageScene(ctx: Ctx): LectureScene | null {
  const { f, input } = ctx;
  const odd = input.oddImage;
  if (!odd) return null;
  const predicted = argmax(odd.probabilities);
  const confidence = odd.probabilities[predicted] ?? 0;
  return scene(
    ctx,
    'odd-image',
    [
      f.line(`${K}.oddImage.lead`, { predicted: input.classNames[predicted] ?? '', percent: f.percent(confidence, confidenceDigits(confidence)) }),
      f.line(`${K}.oddImage.why`, { count: f.count(input.classNames.length) }),
    ],
    { kind: 'odd-image', classNames: input.classNames, gray: odd.gray, probabilities: odd.probabilities },
  );
}

/** Khoá bước trong sổ tay (Studio) → số bước của video. */
const NOTE_STEPS: Readonly<Record<string, LectureStep>> = { data: 1, check: 2, represent: 3, train: 4, evaluate: 5, use: 6 };

function notesScene(ctx: Ctx, step: LectureStep, text: string): LectureScene {
  const trimmed = text.trim();
  // Cắt theo ký tự hiển thị (không tách đôi emoji).
  const chars = Array.from(trimmed);
  const shown = chars.length > NOTE_VIDEO_MAX_CHARS ? `${chars.slice(0, NOTE_VIDEO_MAX_CHARS).join('').trimEnd()}…` : trimmed;
  const id = `notes-${step}` as SceneId;
  return scene(ctx, id, [ctx.f.line(`${K}.notes.lead`, { text: shown })], { kind: 'notes', step, text: shown });
}

/**
 * Chèn ghi chép của học sinh ngay sau cảnh cuối của đúng bước đó — chỉ khi được phép đưa chữ học sinh viết
 * vào video (mặc định tắt). Bước không có cảnh nào thì đặt sau cảnh cuối của bước gần nhất phía trước.
 */
export function withNotes(ctx: Ctx, scenes: readonly LectureScene[]): LectureScene[] {
  if (!ctx.input.includeStudentWriting) return [...scenes];
  const out = [...scenes];
  for (const note of ctx.input.notes) {
    const step = NOTE_STEPS[note.step];
    if (!step || !note.text.trim()) continue;
    const lastOfStepOrBefore = out.reduce((at, s, i) => (s.step !== null && s.step <= step ? i : at), -1);
    if (lastOfStepOrBefore < 0) continue;
    out.splice(lastOfStepOrBefore + 1, 0, notesScene(ctx, step, note.text));
  }
  return out;
}
