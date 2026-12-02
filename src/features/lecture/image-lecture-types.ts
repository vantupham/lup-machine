import type { ScoredItem } from '@/core/ml/findings';
import type { FeatureSummary } from '@/core/lecture/feature-summary';
import type { ImageCredit, RunRecord, Split } from '@/storage/db';
import type { ModelCardFields } from '@/storage/schemas/model-card';
import type { DuplicateExample, LectureLevel } from './lecture-script';

export type LectureRun = Pick<RunRecord, 'number' | 'options' | 'classNames' | 'counts' | 'metrics' | 'guess' | 'conclusion'>;

/** Một ảnh của dự án (theo thứ tự trong Studio) để chọn ảnh minh họa cho video. */
export interface LectureSampleImage {
  readonly id: string;
  readonly classIndex: number;
  readonly split: Split;
  readonly credit: ImageCredit | null;
}

/** Kết quả "Soi kỹ" ở bước 2, đủ để dựng cảnh (null: chưa soi xong). */
export interface LectureDataChecks {
  readonly sameSplitPairs: number;
  readonly leakPairs: number;
  /** Các cặp ảnh gần trùng (rò rỉ trước), theo id ảnh. */
  readonly pairs: readonly DuplicateExample[];
  /** Độ sáng viền (nền) của từng ảnh Huấn luyện. */
  readonly borders: readonly { readonly label: number; readonly border: number }[];
  /** Cặp lớp tách được tốt nhất chỉ bằng độ sáng nền (có thể chưa đủ thành lối tắt). */
  readonly background: { readonly a: number; readonly b: number; readonly accuracy: number; readonly cut: number; readonly isShortcut: boolean } | null;
}

export interface ImageLectureInput {
  readonly projectName: string;
  readonly classNames: readonly string[];
  /** Số ảnh mỗi lớp, cùng thứ tự với classNames. */
  readonly counts: readonly { readonly train: number; readonly test: number }[];
  /** Các ảnh của dự án, theo đúng thứ tự trong Studio (để chọn ảnh minh họa cố định). */
  readonly images: readonly LectureSampleImage[];
  /** Nhật ký huấn luyện, lần cuối là mô hình đang giảng. */
  readonly runs: readonly LectureRun[];
  /** Dự đoán của mô hình hiện tại trên tập Kiểm tra (null: chưa có). */
  readonly evaluation: { readonly items: readonly ScoredItem[] } | null;
  readonly dataChecks: LectureDataChecks | null;
  /** Vector đặc trưng (1280 số) theo id ảnh; thiếu ảnh nào thì cảnh Bước 3 bỏ ảnh đó. */
  readonly vectors: ReadonlyMap<string, ArrayLike<number>>;
  /** Bản đồ 2D và tỉ lệ "ảnh giống nhất cùng lớp" (null: chưa đủ vector). */
  readonly featureSummary: FeatureSummary | null;
  /** Một bước học thật (lô đầu, epoch 1) phát lại từ lần chạy mới nhất (null: mô hình đang mở không khớp). */
  readonly learningStep: LearningStepEvidence | null;
  /** Ảnh Huấn luyện điểm cao nhất mỗi lớp theo mô hình cuối (null: mô hình đang mở không khớp). */
  readonly prototypes: readonly (readonly string[])[] | null;
  /** Bản đồ CAM thật của một ảnh Kiểm tra (null: chưa tính hoặc không có mô hình khớp). */
  readonly cam: CamEvidence | null;
  /** Ảnh Kiểm tra dùng làm "ảnh mới" ở Bước 6, kèm xác suất thật từng lớp. */
  readonly newImage: { readonly imageId: string; readonly actual: number; readonly probabilities: readonly number[] } | null;
  /** Ảnh lạ (toàn màu xám) đã chạy qua mô hình thật: xác suất từng lớp (null: chưa tính). */
  readonly oddImage: { readonly gray: number; readonly probabilities: readonly number[] } | null;
  /** Ghi chép sổ tay theo bước của Studio ('data', 'check', 'represent', 'train', 'evaluate', 'use'). */
  readonly notes: readonly { readonly step: string; readonly text: string }[];
  readonly modelCard: ModelCardFields | null;
  readonly level: LectureLevel;
  /** Chữ học sinh tự viết (kết luận, thẻ mô hình): mặc định không đưa vào video. */
  readonly includeStudentWriting: boolean;
}

export interface LearningStepEvidence {
  readonly imageId: string;
  readonly label: number;
  readonly before: readonly number[];
  readonly after: readonly number[];
  readonly lossBefore: number;
  readonly lossAfter: number;
  readonly batchSize: number;
}

export interface CamEvidence {
  readonly imageId: string;
  readonly actual: number;
  readonly predicted: number;
  readonly confidence: number;
  readonly map: readonly number[];
  readonly side: number;
}

/** Số ảnh đoán sai đặt trong cảnh Ảnh đoán sai; số ảnh tiêu biểu mỗi lớp. */
export const MISTAKE_EXAMPLES = 4;
/** Độ xám của ảnh lạ ở Bước 6 (0–255, cùng giá trị cho cả ba màu). */
export const ODD_IMAGE_GRAY = 128;
/** Ghi chép dài hơn ngần này ký tự thì cắt bớt trong video (sổ tay in đầy đủ). */
export const NOTE_VIDEO_MAX_CHARS = 400;
export const PROTOTYPES_PER_CLASS = 3;

/** Chênh Huấn luyện − Kiểm tra từ mức này trở lên thì nhắc chuyện học thuộc. */
export const OVERFIT_GAP = 0.15;
/** Số ảnh thu nhỏ mỗi lớp trong cảnh Dữ liệu. */
export const THUMBS_PER_CLASS = 3;
/** Cạnh ảnh mô hình nhận (điểm ảnh) và ô phóng to ở giữa ảnh trong cảnh "Ảnh là một bảng số". */
export const IMAGE_SIDE = 224;
export const PIXEL_PATCH = 4;
/** Số cặp ảnh gần trùng đặt cạnh nhau trong cảnh Soi kỹ. */
export const DUPLICATE_EXAMPLES = 2;
