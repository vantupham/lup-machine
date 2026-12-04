import type { TFunction } from 'i18next';
import type { Finding } from '@/core/ml/findings';
import type { LectureFormat } from './lecture-format';
import type { LectureScene, LectureStep, NarrationLine, SceneId, SceneVisual } from './lecture-script';
import { THUMBS_PER_CLASS, type ImageLectureInput, type LectureRun, type LectureSampleImage } from './image-lecture-types';

/** Bước của Studio mà mỗi cảnh giảng: video đi đúng thứ tự 1 Dữ liệu … 6 Sử dụng. */
export const STEP_OF: Readonly<Record<SceneId, LectureStep | null>> = {
  cover: null,
  title: null,
  data: 1,
  pixels: 1,
  quality: 2,
  'data-check': 2,
  backgrounds: 2,
  network: 3,
  features: 3,
  embedding: 3,
  training: 4,
  'learning-step': 4,
  prototypes: 4,
  experiments: 4,
  evaluation: 5,
  mistakes: 5,
  cam: 5,
  'new-image': 6,
  'odd-image': 6,
  limits: 6,
  sample: 1,
  vector: 3,
  trials: 4,
  importance: 5,
  regression: 5,
  prediction: 6,
  'notes-1': 1,
  'notes-2': 2,
  'notes-3': 3,
  'notes-4': 4,
  'notes-5': 5,
  'notes-6': 6,
  summary: null,
  credits: null,
  outro: null,
};

export const K = 'lecture.image';

/** Mọi thứ các hàm dựng cảnh cần: chữ, định dạng số, dữ liệu dự án, và các lựa chọn đã chốt. */
export interface Ctx {
  readonly t: TFunction;
  readonly f: LectureFormat;
  readonly input: ImageLectureInput;
  readonly run: LectureRun;
  readonly findings: readonly Finding[];
  readonly matrix: readonly (readonly number[])[];
  /** Ảnh thu nhỏ đã chọn cho từng lớp. */
  readonly thumbs: readonly (readonly string[])[];
  /** Ảnh minh họa chính (ảnh đầu tiên của lớp đầu tiên). */
  readonly featured: string | null;
}

/** Câu có điều kiện: `cond && f.line(...)` cho ra false / '' / undefined khi không đủ điều kiện. */
export type MaybeLine = NarrationLine | null | undefined | false | '';

export function scene(ctx: Ctx, id: SceneId, lines: readonly MaybeLine[], visual: SceneVisual): LectureScene {
  return { id, title: ctx.t(`${K}.titles.${id}`), step: STEP_OF[id], lines: lines.filter((l): l is NarrationLine => Boolean(l)), visual };
}

export const lastMetrics = (run: LectureRun) => run.metrics.at(-1) ?? null;

/** Ảnh thu nhỏ mỗi lớp: ưu tiên ảnh Huấn luyện, theo thứ tự trong Studio (cố định giữa các lần xuất). */
export function pickThumbs(images: readonly LectureSampleImage[], numClasses: number, perClass = THUMBS_PER_CLASS): string[][] {
  return Array.from({ length: numClasses }, (_, c) => {
    const own = images.filter((img) => img.classIndex === c);
    return [...own.filter((img) => img.split === 'train'), ...own.filter((img) => img.split === 'test')].slice(0, perClass).map((img) => img.id);
  });
}
