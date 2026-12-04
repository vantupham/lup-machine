import type { ScoredItem } from '@/core/ml/findings';
import type { ModelCardFields } from '@/storage/schemas/model-card';
import type { ClassCount, LectureLevel, LectureSubject, SampleShow, SceneVisual, VectorCell } from '../lecture-script';

/** Một lần huấn luyện trong nhật ký thí nghiệm, đã kèm tên mô hình (đã dịch) để đọc trong video. */
export interface TrialRun {
  readonly number: number;
  readonly metric: 'accuracy' | 'r2';
  readonly train: number | null;
  readonly test: number | null;
  /** Tên mô hình, ví dụ "Cây quyết định". */
  readonly model: string;
  /** Cài đặt chính đọc ở mức Chuyên gia, ví dụ "C = 1" (rỗng: không đọc). */
  readonly detail: string;
  readonly guess: number | null;
  readonly conclusion: string | null;
}

export type TrialEvaluation =
  | { readonly task: 'classification'; readonly items: readonly ScoredItem[] }
  | {
      readonly task: 'regression';
      readonly points: readonly { readonly actual: number; readonly predicted: number }[];
      readonly r2: number | null;
      /** Sai số tuyệt đối trung bình trên tập Kiểm tra. */
      readonly mae: number | null;
    };

/** Dữ liệu thật của một dự án âm thanh / tư thế / văn bản / bảng số để dựng video bài giảng. */
export interface TrialLectureInput {
  readonly subject: LectureSubject;
  readonly projectName: string;
  readonly task: 'classification' | 'regression';
  /** Phân loại: tên các lớp. Hồi quy: rỗng. */
  readonly classNames: readonly string[];
  /** Tên cột đáp án (bảng số) hoặc null. */
  readonly target: string | null;
  /** Số mẫu Huấn luyện / Kiểm tra mỗi lớp (hồi quy: một hàng mang tên cột đáp án). */
  readonly counts: readonly ClassCount[];
  /** Cảnh báo của trợ lý soát dữ liệu, đã thành câu. */
  readonly problems: readonly string[];
  /** Nhật ký thí nghiệm (lần cuối là mô hình đang giảng). */
  readonly runs: readonly TrialRun[];
  /** Kết quả của mô hình đang mở trên tập Kiểm tra (null: chưa có mô hình khớp lần chạy cuối). */
  readonly evaluation: TrialEvaluation | null;
  readonly sample: { readonly show: SampleShow; readonly features: readonly string[] } | null;
  readonly vector: { readonly caption: string; readonly cells: readonly VectorCell[]; readonly total: number } | null;
  /** Đặc trưng ảnh hưởng nhiều nhất; `method`: đọc từ trọng số (mô hình tuyến tính) hay từ cây quyết định. */
  readonly importance: { readonly method: 'weights' | 'tree' | 'words'; readonly items: readonly { readonly label: string; readonly value: number }[] } | null;
  readonly prediction: Omit<Extract<SceneVisual, { kind: 'prediction' }>, 'kind'> | null;
  readonly notes: readonly { readonly step: string; readonly text: string }[];
  readonly modelCard: ModelCardFields | null;
  readonly level: LectureLevel;
  readonly includeStudentWriting: boolean;
}

/** Số đặc trưng quan trọng nhất đưa lên hình. */
export const IMPORTANCE_ITEMS = 6;
/** Số ô tối đa của dãy số ở cảnh Bước 3. */
export const VECTOR_CELLS = 10;
/** Số dòng mẫu ở cảnh Bước 1. */
export const SAMPLE_ROWS = 5;
/** Số cột tối đa của bảng mẫu (cột cuối là cột đáp án). */
export const SAMPLE_COLUMNS = 5;
/** Số chấm tối đa ở cảnh hồi quy. */
export const REGRESSION_POINTS = 200;
