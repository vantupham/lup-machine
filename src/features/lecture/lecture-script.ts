import type { EpochMetrics, ImageCredit } from '@/storage/db';
import type { Finding } from '@/core/ml/findings';

/** Kịch bản video bài giảng: không phụ thuộc khổ hình; khổ 16:9 / 9:16 chỉ ảnh hưởng lúc dựng hình. */
export type AspectRatio = '16:9' | '9:16';
export type LectureLevel = 'explore' | 'expert';

/** Một câu lời giảng: `display` làm phụ đề (giữ chữ số), `spoken` cho giọng đọc (số viết bằng chữ). */
export interface NarrationLine {
  readonly display: string;
  readonly spoken: string;
  /** 'child': câu hỏi của bạn nhỏ trong chế độ hỏi–đáp (giọng máy kiểu trẻ em đọc); mặc định là lời giảng. */
  readonly speaker?: 'child';
}

export type SceneId =
  | 'cover'
  | 'title'
  | 'data'
  | 'pixels'
  | 'quality'
  | 'data-check'
  | 'backgrounds'
  | 'network'
  | 'features'
  | 'embedding'
  | 'training'
  | 'learning-step'
  | 'prototypes'
  | 'evaluation'
  | 'mistakes'
  | 'cam'
  | 'experiments'
  | 'new-image'
  | 'odd-image'
  | 'limits'
  | 'sample'
  | 'vector'
  | 'trials'
  | 'importance'
  | 'regression'
  | 'prediction'
  | 'notes-1'
  | 'notes-2'
  | 'notes-3'
  | 'notes-4'
  | 'notes-5'
  | 'notes-6'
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

/** Một cặp ảnh gần trùng tìm được khi soi kỹ (id hai ảnh, số bit dấu vân tay khác nhau). */
export interface DuplicateExample {
  readonly a: string;
  readonly b: string;
  readonly isLeak: boolean;
  readonly diff: number;
}

/** Một ảnh Kiểm tra máy đoán sai. */
export interface MistakeExample {
  readonly imageId: string;
  readonly actual: number;
  readonly predicted: number;
  readonly confidence: number;
}

/** Vùng ô vuông phóng to trên ảnh (điểm ảnh, trên ảnh 224 × 224). */
export interface PixelPatch {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

/** Loại dự án huấn luyện tức thì (không phải ảnh): chọn câu chữ riêng trên hình (khóa i18n có hậu tố _<loại>). */
export type LectureSubject = 'audio' | 'pose' | 'text' | 'tabular';

/** Một mẫu thật ở cảnh Bước 1 của dự án không phải ảnh. */
export type SampleShow =
  /** Vài dòng đầu của bảng: tên cột (cột cuối là cột đáp án) và giá trị đã đổi thành chữ. */
  | { readonly type: 'table'; readonly columns: readonly string[]; readonly rows: readonly (readonly string[])[] }
  /** Vài câu thật, mỗi câu kèm lớp của nó. */
  | { readonly type: 'text'; readonly items: readonly { readonly classIndex: number; readonly text: string }[]; readonly classNames: readonly string[] }
  /** Vài mẫu vẽ được (ảnh phổ âm thanh, khung xương), mỗi mẫu kèm lớp của nó. */
  | { readonly type: 'figures'; readonly items: readonly { readonly classIndex: number; readonly figure: SampleFigure }[]; readonly classNames: readonly string[] };

/** Một mẫu vẽ lại từ chính các con số máy dùng. */
export type SampleFigure =
  /** Ảnh phổ rút gọn: values[s * bands + m] = độ to (dB) của dải tần m trong đoạn thời gian s. */
  | { readonly type: 'spectrogram'; readonly values: readonly number[]; readonly bands: number; readonly segments: number }
  /** Khung xương đã chuẩn hóa (trục y hướng xuống như ảnh); khớp không thấy rõ là null. */
  | { readonly type: 'skeleton'; readonly points: readonly ({ readonly x: number; readonly y: number } | null)[]; readonly edges: readonly (readonly [number, number])[] };

/** Một ô của dãy số biểu diễn một mẫu: tên, giá trị gốc (nếu có) và con số máy dùng. */
export interface VectorCell {
  readonly label: string;
  readonly from: string | null;
  readonly value: number;
}

/** Một lần huấn luyện trong nhật ký thí nghiệm (điểm có thể là độ chính xác hoặc R²). */
export interface TrialBar {
  readonly number: number;
  readonly train: number | null;
  readonly test: number | null;
}

/** Số liệu thật để dựng hình cho từng cảnh. */
export type SceneVisual =
  /** Bìa đầu video (không lời): tên dự án thật to, các lớp, ảnh thật, thương hiệu LUP Machine và link. */
  | { readonly kind: 'cover'; readonly projectName: string; readonly classNames: readonly string[]; readonly imageIds: readonly string[] }
  /** Mở đầu: tên dự án, các lớp, và một ảnh thật mỗi lớp (đã làm mờ mặt) để video không mở bằng khung trống. */
  | { readonly kind: 'title'; readonly projectName: string; readonly classNames: readonly string[]; readonly imageIds?: readonly string[] }
  | {
      readonly kind: 'data';
      readonly classes: readonly ClassCount[];
      /** Id ảnh thu nhỏ của từng lớp (cùng thứ tự với classes). */
      readonly thumbs: readonly (readonly string[])[];
    }
  | { readonly kind: 'pixels'; readonly imageId: string | null; readonly side: number; readonly patch: PixelPatch }
  /** Bước 2: các quy tắc của trợ lý soát dữ liệu, mỗi dòng đạt / chưa đạt với số thật. */
  | { readonly kind: 'quality'; readonly rows: readonly { readonly ok: boolean; readonly text: string }[] }
  | {
      readonly kind: 'data-check';
      readonly sameSplitPairs: number;
      readonly leakPairs: number;
      /** Vài cặp ảnh gần trùng thật để đặt cạnh nhau (rò rỉ trước). */
      readonly pairs: readonly DuplicateExample[];
    }
  /** Bước 2: độ sáng nền của từng ảnh Huấn luyện theo lớp, kèm ngưỡng tốt nhất của cặp lớp dễ tách nhất. */
  | {
      readonly kind: 'backgrounds';
      readonly classNames: readonly string[];
      readonly values: readonly (readonly number[])[];
      readonly best: { readonly a: number; readonly b: number; readonly accuracy: number; readonly cut: number; readonly isShortcut: boolean } | null;
    }
  | {
      readonly kind: 'network';
      readonly totalLayers: number;
      readonly frozenParams: number;
      readonly featureDim: number;
      readonly denseParams: number;
      readonly classNames: readonly string[];
      readonly inputImageId: string | null;
    }
  /** Bước 3: vector đặc trưng thật của vài ảnh và độ giống cosine giữa chúng. */
  | {
      readonly kind: 'features';
      readonly items: readonly { readonly imageId: string; readonly classIndex: number; readonly values: readonly number[] }[];
      /** Độ giống giữa ảnh 1 với ảnh 2 (cùng lớp) và ảnh 1 với ảnh 3 (khác lớp). */
      readonly sameClass: number;
      readonly otherClass: number;
    }
  /** Bước 3: bản đồ 2D (PCA) của mọi ảnh, tô màu theo lớp; vài ảnh minh họa đặt cạnh chấm của nó. */
  | {
      readonly kind: 'embedding';
      readonly classNames: readonly string[];
      readonly points: readonly { readonly id: string; readonly label: number; readonly x: number; readonly y: number }[];
      readonly highlights: readonly string[];
    }
  | { readonly kind: 'training'; readonly metrics: readonly EpochMetrics[]; readonly epochs: number }
  /** Bước 4 (Chuyên gia): một bước học thật trên một ảnh của lô đầu tiên — xác suất và sai số trước / sau. */
  | {
      readonly kind: 'learning-step';
      readonly imageId: string;
      readonly label: number;
      readonly classNames: readonly string[];
      readonly before: readonly number[];
      readonly after: readonly number[];
      readonly lossBefore: number;
      readonly lossAfter: number;
      readonly batchSize: number;
    }
  /** Bước 4: mỗi lớp vài ảnh Huấn luyện được mô hình cuối chấm điểm cao nhất cho chính lớp đó. */
  | { readonly kind: 'prototypes'; readonly classNames: readonly string[]; readonly images: readonly (readonly string[])[] }
  | { readonly kind: 'evaluation'; readonly classNames: readonly string[]; readonly matrix: readonly (readonly number[])[]; readonly findings: readonly Finding[] }
  /** Bước 5: ảnh Kiểm tra máy đoán sai thật (tin cậy cao nhất trước). */
  | { readonly kind: 'mistakes'; readonly classNames: readonly string[]; readonly items: readonly MistakeExample[] }
  /** Bước 5: bản đồ CAM 7 × 7 của lớp máy đoán, đặt chồng lên ảnh. */
  | {
      readonly kind: 'cam';
      readonly imageId: string;
      readonly classNames: readonly string[];
      readonly actual: number;
      readonly predicted: number;
      readonly confidence: number;
      /** Giá trị theo hàng (side × side), có dấu: dương ủng hộ lớp máy đoán. */
      readonly map: readonly number[];
      readonly side: number;
    }
  | { readonly kind: 'experiments'; readonly runs: readonly { readonly number: number; readonly testAccuracy: number | null }[] }
  | { readonly kind: 'limits'; readonly classNames: readonly string[] }
  /** Bước 6: một ảnh Kiểm tra thật (máy chưa học) qua mô hình — xác suất từng lớp và kết quả. */
  | {
      readonly kind: 'new-image';
      readonly imageId: string;
      readonly classNames: readonly string[];
      readonly actual: number;
      readonly probabilities: readonly number[];
    }
  /** Bước 6: ảnh lạ (toàn màu xám, không thuộc lớp nào) qua mô hình thật — máy vẫn chọn một lớp. */
  | { readonly kind: 'odd-image'; readonly classNames: readonly string[]; readonly gray: number; readonly probabilities: readonly number[] }
  /** Bước 1 (không phải ảnh): vài mẫu thật của dự án. */
  | { readonly kind: 'sample'; readonly show: SampleShow }
  /** Bước 3 (không phải ảnh): một mẫu thành dãy số máy dùng (tối đa vài chục ô, phần còn lại ghi "…"). */
  | { readonly kind: 'vector'; readonly caption: string; readonly cells: readonly VectorCell[]; readonly total: number }
  /** Bước 4 (không phải ảnh): điểm Huấn luyện / Kiểm tra của từng lần chạy, lần cuối là mô hình đang giảng. */
  | { readonly kind: 'trials'; readonly metric: 'accuracy' | 'r2'; readonly model: string; readonly runs: readonly TrialBar[] }
  /** Bước 5: đặc trưng ảnh hưởng nhiều nhất đến kết quả (độ lớn, đã chuẩn hóa để so được với nhau). */
  | { readonly kind: 'importance'; readonly items: readonly { readonly label: string; readonly value: number }[] }
  /** Bước 5 (hồi quy): mỗi chấm là một mẫu Kiểm tra, ngang là giá trị thật, dọc là máy dự đoán. */
  | { readonly kind: 'regression'; readonly target: string; readonly points: readonly { readonly actual: number; readonly predicted: number }[]; readonly r2: number | null }
  /** Bước 6 (không phải ảnh): một mẫu Kiểm tra qua mô hình thật. */
  | {
      readonly kind: 'prediction';
      readonly caption: string;
      readonly fields: readonly { readonly label: string; readonly value: string }[];
      /** Mẫu vẽ được (âm thanh, tư thế): vẽ thay cho các trường. */
      readonly figure?: SampleFigure;
      readonly result:
        | { readonly task: 'classification'; readonly classNames: readonly string[]; readonly actual: number; readonly probabilities: readonly number[] }
        | { readonly task: 'regression'; readonly target: string; readonly actual: number; readonly predicted: number };
    }
  /** Ghi chép của học sinh ở một bước (chỉ khi được phép đưa chữ học sinh viết vào video). */
  | { readonly kind: 'notes'; readonly step: LectureStep; readonly text: string }
  | {
      readonly kind: 'summary';
      /** Điểm để tổng kết: ưu tiên Kiểm tra, không có ảnh Kiểm tra thì Huấn luyện. `metric: 'r2'`: điểm là R² (hồi quy). */
      readonly score: { readonly split: 'test' | 'train'; readonly accuracy: number; readonly metric?: 'r2' } | null;
      /** Cặp lớp hay nhầm nhất trên tập Kiểm tra (null: không nhầm hoặc chưa đánh giá). */
      readonly confusion: { readonly actual: string; readonly predicted: string } | null;
    }
  /** Ghi công các ảnh có giấy phép đã xuất hiện trong video (bắt buộc với CC BY). */
  /** `hasVoice`: danh sách có cả ghi công giọng máy (câu dẫn nói "ảnh và giọng máy" thay vì chỉ "ảnh"). */
  | { readonly kind: 'credits'; readonly credits: readonly ImageCredit[]; readonly hasVoice?: boolean }
  /** Cảnh kết: dòng chữ giới thiệu LUP Machine, không có lời đọc. */
  /** captionSafe: bản ngắn có phụ đề karaoke ở cảnh kết → chỉ vẽ link + mã QR, gọn phía trên phụ đề. */
  | { readonly kind: 'outro'; readonly captionSafe?: boolean };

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
  /** 'short': bản ngắn đăng mạng xã hội (phụ đề kiểu karaoke); mặc định là bài giảng đầy đủ. */
  readonly format?: 'full' | 'short';
  /** Dự án không phải ảnh: loại dự án (mặc định là dự án ảnh). */
  readonly subject?: LectureSubject;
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

/**
 * Số chữ số thập phân khi hiện độ tin: không bao giờ hiện "100%" khi máy chưa tin tuyệt đối
 * (99,7% làm tròn thành 100% sẽ gây hiểu nhầm), cùng quy tắc với floorPercent của ứng dụng.
 */
export function confidenceDigits(p: number): number {
  return p >= 0.995 && p < 1 ? 1 : 0;
}

/** Id các ảnh thật mà một cảnh vẽ ra. */
export function visualImageIds(visual: SceneVisual): string[] {
  switch (visual.kind) {
    case 'cover':
      return [...visual.imageIds];
    case 'title':
      return [...(visual.imageIds ?? [])];
    case 'data':
      return visual.thumbs.flat();
    case 'pixels':
      return visual.imageId ? [visual.imageId] : [];
    case 'network':
      return visual.inputImageId ? [visual.inputImageId] : [];
    case 'data-check':
      return visual.pairs.flatMap((p) => [p.a, p.b]);
    case 'features':
      return visual.items.map((item) => item.imageId);
    case 'embedding':
      return [...visual.highlights];
    case 'learning-step':
    case 'cam':
    case 'new-image':
      return [visual.imageId];
    case 'prototypes':
      return visual.images.flat();
    case 'mistakes':
      return visual.items.map((item) => item.imageId);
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
