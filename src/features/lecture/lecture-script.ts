import type { EpochMetrics, ImageCredit } from '@/storage/db';
import type { Finding } from '@/core/ml/findings';

/** Kịch bản video bài giảng: không phụ thuộc khổ hình; khổ 16:9 / 9:16 chỉ ảnh hưởng lúc dựng hình. */
export type AspectRatio = '16:9' | '9:16';
export type LectureLevel = 'explore' | 'expert';

/** Một câu lời giảng: `display` làm phụ đề (giữ chữ số), `spoken` cho giọng đọc (số viết bằng chữ). */
export interface NarrationLine {
  readonly display: string;
  readonly spoken: string;
}

export type SceneId =
  | 'title'
  | 'data'
  | 'pixels'
  | 'data-check'
  | 'network'
  | 'training'
  | 'evaluation'
  | 'experiments'
  | 'limits'
  | 'summary'
  | 'credits'
  | 'outro';

/** Bước tương ứng trong Studio (1 Dữ liệu … 6 Sử dụng): video đi đúng thứ tự các bước học sinh đã làm. */
export type LectureStep = 1 | 2 | 3 | 4 | 5 | 6;
export const LECTURE_STEPS = 6;

export interface ClassCount {
  readonly name: string;
  readonly train: number;
  readonly test: number;
}

/** Một ảnh thật của dự án dùng trong video (theo id mẫu), kèm ghi công nếu lấy từ bộ dữ liệu có giấy phép. */
export interface LectureImageRef {
  readonly id: string;
  readonly credit: ImageCredit | null;
}

/** Vùng ô vuông phóng to trên ảnh (điểm ảnh, trên ảnh 224 × 224). */
export interface PixelPatch {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

/** Số liệu thật để dựng hình cho từng cảnh. */
export type SceneVisual =
  | { readonly kind: 'title'; readonly projectName: string; readonly classNames: readonly string[] }
  | {
      readonly kind: 'data';
      readonly classes: readonly ClassCount[];
      /** Id ảnh thu nhỏ của từng lớp (cùng thứ tự với classes). */
      readonly thumbs: readonly (readonly string[])[];
    }
  | { readonly kind: 'pixels'; readonly imageId: string | null; readonly side: number; readonly patch: PixelPatch }
  | { readonly kind: 'data-check'; readonly sameSplitPairs: number; readonly leakPairs: number; readonly shortcutAccuracy: number | null }
  | {
      readonly kind: 'network';
      readonly totalLayers: number;
      readonly frozenParams: number;
      readonly featureDim: number;
      readonly denseParams: number;
      readonly classNames: readonly string[];
      readonly inputImageId: string | null;
    }
  | { readonly kind: 'training'; readonly metrics: readonly EpochMetrics[]; readonly epochs: number }
  | { readonly kind: 'evaluation'; readonly classNames: readonly string[]; readonly matrix: readonly (readonly number[])[]; readonly findings: readonly Finding[] }
  | { readonly kind: 'experiments'; readonly runs: readonly { readonly number: number; readonly testAccuracy: number | null }[] }
  | { readonly kind: 'limits'; readonly classNames: readonly string[] }
  | {
      readonly kind: 'summary';
      /** Điểm để tổng kết: ưu tiên Kiểm tra, không có ảnh Kiểm tra thì Huấn luyện. */
      readonly score: { readonly split: 'test' | 'train'; readonly accuracy: number } | null;
      /** Cặp lớp hay nhầm nhất trên tập Kiểm tra (null: không nhầm hoặc chưa đánh giá). */
      readonly confusion: { readonly actual: string; readonly predicted: string } | null;
    }
  /** Ghi công các ảnh có giấy phép đã xuất hiện trong video (bắt buộc với CC BY). */
  | { readonly kind: 'credits'; readonly credits: readonly ImageCredit[] }
  /** Cảnh kết: dòng chữ giới thiệu LUP Machine, không có lời đọc. */
  | { readonly kind: 'outro' };

export interface LectureScene {
  readonly id: SceneId;
  readonly title: string;
  /** Bước của Studio mà cảnh này giảng (null: mở đầu, tổng kết, ghi công, kết). */
  readonly step: LectureStep | null;
  readonly lines: readonly NarrationLine[];
  readonly visual: SceneVisual;
  /** Cảnh không lời: hiện trong chừng này giây (mặc định SILENT_SCENE_SECONDS). */
  readonly holdSeconds?: number;
}

export interface LectureScript {
  readonly language: string;
  readonly level: LectureLevel;
  readonly scenes: readonly LectureScene[];
  /** Mọi ảnh thật mà các cảnh dùng (để tải, làm mờ mặt và ghi công). */
  readonly images: readonly LectureImageRef[];
}

/** Cảnh ghi công chia trang: mỗi trang chừng này tác giả (đủ chỗ, chữ vẫn đọc được). */
export const CREDITS_PER_PAGE = 8;
/** Mỗi trang ghi công hiện chừng này giây. */
export const CREDITS_PAGE_SECONDS = 4;

export function creditPages(count: number): number {
  return Math.max(1, Math.ceil(count / CREDITS_PER_PAGE));
}

/** Id các ảnh thật mà một cảnh vẽ ra. */
export function visualImageIds(visual: SceneVisual): string[] {
  switch (visual.kind) {
    case 'data':
      return visual.thumbs.flat();
    case 'pixels':
      return visual.imageId ? [visual.imageId] : [];
    case 'network':
      return visual.inputImageId ? [visual.inputImageId] : [];
    default:
      return [];
  }
}

/** Ghi công khác nhau (cùng tác giả, giấy phép, nguồn chỉ tính một lần). */
export function uniqueCredits(credits: readonly (ImageCredit | null | undefined)[]): ImageCredit[] {
  const seen = new Map<string, ImageCredit>();
  for (const credit of credits) {
    if (credit) seen.set(`${credit.author}|${credit.license}|${credit.source}`, credit);
  }
  return [...seen.values()];
}
