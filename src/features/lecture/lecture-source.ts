import type { LectureLevel, LectureScript } from './lecture-script';
import type { LectureImageAsset } from './render/paint-env';

/** Lựa chọn của hộp thoại video ảnh hưởng tới kịch bản. */
export interface LectureOptions {
  readonly level: LectureLevel;
  readonly includeStudentWriting: boolean;
}

/** Một dòng trạng thái dưới các lựa chọn (đang soi kỹ, thiếu cảnh Đánh giá, lỗi…). */
export interface LectureNotice {
  readonly text: string;
  readonly tone: 'muted' | 'danger';
}

/**
 * Kịch bản và tư liệu của video bài giảng, do từng loại dự án dựng từ dữ liệu thật:
 * hộp thoại video không cần biết đó là dự án ảnh, âm thanh hay bảng số.
 */
export interface LectureSource {
  readonly script: LectureScript | null;
  readonly images: ReadonlyMap<string, LectureImageAsset>;
  /** Trạng thái tải ảnh (dự án không có ảnh: luôn 'ready'). */
  readonly imagesPhase: 'loading' | 'ready' | 'error';
  /** Còn đang tính (soi kỹ, làm mờ mặt, CAM…): chưa cho xuất video để video không thiếu cảnh. */
  readonly isBusy: boolean;
  readonly notices: readonly LectureNotice[];
}

/** Hook dựng nguồn cho hộp thoại; gọi đúng một lần mỗi lần vẽ (là một hook). */
export type UseLectureSource = (options: LectureOptions) => LectureSource;

export const NO_LECTURE_IMAGES: ReadonlyMap<string, LectureImageAsset> = new Map();
