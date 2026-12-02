import type { ScoredItem } from '@/core/ml/findings';
import type { ClassPairBackground, DuplicatePair } from '@/core/data/deep-checks';
import type { ClassRecord, RunRecord, SampleRecord } from '@/storage/db';
import type { ModelCardFields } from '@/storage/schemas/model-card';
import type { SamplePrediction } from '@/features/studio/image/lab/lab-data';
import type { FeatureSummary } from '@/core/lecture/feature-summary';
import type { CamEvidence, ImageLectureInput, LectureDataChecks } from './image-lecture-types';
import type { LabeledVectors, SoftmaxParams } from '@/core/ml/softmax-regression';
import { learningStepEvidence, pickNewImage, prototypeIds } from './model-evidence';
import type { LectureLevel } from './lecture-script';

/** Mô hình đang mở trong trang (ImageLab): chỉ dùng dự đoán khi đúng là lần chạy mới nhất, ở epoch cuối. */
export interface CurrentModel {
  readonly runNumber: number | null;
  /** Dấu vân tay dữ liệu HIỆN TẠI (lớp + ảnh + tập): khác lần chạy thì dự đoán không còn khớp nhật ký. */
  readonly fingerprint: string;
  readonly isStale: boolean;
  readonly isTraining: boolean;
  readonly isFinalEpoch: boolean;
  readonly predictions: ReadonlyMap<string, SamplePrediction>;
}

export interface DeepCheckSummary {
  /** Chỉ số a, b của cặp ảnh trỏ vào `images`. */
  readonly duplicates: readonly DuplicatePair[];
  readonly backgrounds: readonly ClassPairBackground[];
  /** Các ảnh đã đo (cùng thứ tự với chỉ số trong duplicates). */
  readonly images: readonly { readonly id: string; readonly label: number; readonly split: 'train' | 'test'; readonly border: number }[];
}

export interface ImageLectureSources {
  readonly projectName: string;
  readonly classes: readonly ClassRecord[];
  readonly samples: readonly SampleRecord[];
  /** Nhật ký như repository trả về: lần MỚI NHẤT trước. */
  readonly runs: readonly RunRecord[];
  readonly current: CurrentModel;
  /** null: chưa soi xong. */
  readonly deepCheck: DeepCheckSummary | null;
  /** Vector đặc trưng theo id ảnh (đã trích ở bước 3). */
  readonly vectors: ReadonlyMap<string, ArrayLike<number>>;
  readonly featureSummary: FeatureSummary | null;
  /** Mô hình cuối đang mở và đúng dữ liệu Huấn luyện của nó (null: chưa có). */
  readonly model: { readonly params: SoftmaxParams; readonly train: LabeledVectors; readonly trainIds: readonly string[] } | null;
  /** CAM đã tính (bất đồng bộ) cho ảnh chọn bởi pickCamTarget. */
  readonly cam: CamEvidence | null;
  /** Ảnh xám đã chạy qua mô hình (bất đồng bộ). */
  readonly oddImage: ImageLectureInput['oddImage'];
  /** Ghi chép sổ tay của dự án. */
  readonly notes: ImageLectureInput['notes'];
  readonly modelCard: ModelCardFields | null;
  readonly level: LectureLevel;
  readonly includeStudentWriting: boolean;
}

/** Bản đồ 2D tính trên tối đa chừng này ảnh (chọn đều theo thứ tự): PCA và so từng cặp vẫn nhanh. */
export const MAP_MAX_POINTS = 300;

/** Các ảnh đã có vector, theo thứ tự trong Studio; quá nhiều thì lấy đều cách quãng (cố định, không ngẫu nhiên). */
export function featureItems(
  classes: readonly ClassRecord[],
  samples: readonly SampleRecord[],
  vectors: ReadonlyMap<string, ArrayLike<number>>,
  max = MAP_MAX_POINTS,
): { readonly id: string; readonly label: number; readonly vector: ArrayLike<number> }[] {
  const index = new Map(classes.map((c, i) => [c.id, i]));
  const all = samples.flatMap((s) => {
    const label = index.get(s.classId);
    const vector = vectors.get(s.id);
    return label === undefined || !vector ? [] : [{ id: s.id, label, vector }];
  });
  if (all.length <= max) return all;
  const step = all.length / max;
  return Array.from({ length: max }, (_, i) => all[Math.floor(i * step)]!);
}

/** Mô hình đang mở có đúng là lần chạy mới nhất trong nhật ký, ở epoch cuối, cùng dữ liệu không. */
export function isCurrentModelLatest(sources: Pick<ImageLectureSources, 'runs' | 'current'>): boolean {
  const { current } = sources;
  const latest = sources.runs[0];
  // Chạy lại / khôi phục một lần cũ sau khi đã sửa dữ liệu thì isStale vẫn false: so thêm dấu vân tay.
  if (!latest || latest.fingerprint !== current.fingerprint) return false;
  return current.runNumber === latest.number && !current.isStale && !current.isTraining && current.isFinalEpoch;
}

/** Dự đoán trên tập Kiểm tra của mô hình đang mở, nếu nó khớp lần chạy mới nhất trong nhật ký. */
export function testEvaluation(sources: Pick<ImageLectureSources, 'samples' | 'runs' | 'current'>): { readonly items: readonly ScoredItem[] } | null {
  const { current } = sources;
  if (!isCurrentModelLatest(sources)) return null;
  const items: ScoredItem[] = [];
  for (const sample of sources.samples) {
    if (sample.split !== 'test') continue;
    const p = current.predictions.get(sample.id);
    if (p) items.push({ id: sample.id, actual: p.actual, predicted: p.predicted, confidence: p.probabilities[p.predicted] ?? 0 });
  }
  return items.length > 0 ? { items } : null;
}

/** Kết quả soi kỹ theo id ảnh; cặp lớp tách tốt nhất bằng nền (lối tắt được ưu tiên, rồi độ chính xác). */
export function summarizeDeepCheck(check: DeepCheckSummary | null): LectureDataChecks | null {
  if (!check) return null;
  const best = [...check.backgrounds].sort((x, y) => Number(y.isShortcut) - Number(x.isShortcut) || y.accuracy - x.accuracy)[0];
  const idOf = (index: number) => check.images[index]?.id;
  return {
    leakPairs: check.duplicates.filter((p) => p.isLeak).length,
    sameSplitPairs: check.duplicates.filter((p) => !p.isLeak).length,
    pairs: check.duplicates.flatMap((p) => {
      const a = idOf(p.a);
      const b = idOf(p.b);
      return a && b ? [{ a, b, isLeak: p.isLeak, diff: p.diff }] : [];
    }),
    borders: check.images.filter((img) => img.split === 'train').map((img) => ({ label: img.label, border: img.border })),
    background: best ? { a: best.a, b: best.b, accuracy: best.accuracy, cut: best.cut, isShortcut: best.isShortcut } : null,
  };
}

/** Bước học thật và ảnh tiêu biểu: chỉ khi mô hình đang mở đúng là lần chạy mới nhất (cùng seed, cùng dữ liệu). */
function modelInputs(sources: ImageLectureSources): Pick<ImageLectureInput, 'learningStep' | 'prototypes' | 'cam' | 'newImage' | 'oddImage'> {
  const latest = sources.runs[0];
  const model = sources.model;
  if (!latest || !model || !isCurrentModelLatest(sources)) return { learningStep: null, prototypes: null, cam: null, newImage: null, oddImage: null };
  return {
    learningStep: learningStepEvidence(model.train, model.trainIds, latest.options),
    prototypes: prototypeIds(model.params, model.train, model.trainIds),
    cam: sources.cam,
    newImage: newImageEvidence(sources),
    oddImage: sources.oddImage,
  };
}

/** Ảnh mới ở Bước 6: ảnh Kiểm tra (máy chưa học) với xác suất thật từng lớp của mô hình đang mở. */
function newImageEvidence(sources: ImageLectureSources): ImageLectureInput['newImage'] {
  const items = testEvaluation(sources)?.items ?? [];
  const pick = pickNewImage(items);
  const prediction = pick ? sources.current.predictions.get(pick.id) : undefined;
  if (!pick || !prediction) return null;
  return { imageId: pick.id, actual: pick.actual, probabilities: Array.from(prediction.probabilities) };
}

/** Gom dữ liệu đang có trong trang dự án ảnh thành đầu vào cho kịch bản bài giảng. */
export function imageLectureInput(sources: ImageLectureSources): ImageLectureInput {
  const classNames = sources.classes.map((c) => c.name);
  const count = (classId: string, split: 'train' | 'test') => sources.samples.filter((s) => s.classId === classId && s.split === split).length;
  const counts = sources.classes.map((c) => ({ train: count(c.id, 'train'), test: count(c.id, 'test') }));
  const classIndex = new Map(sources.classes.map((c, i) => [c.id, i]));
  const images = sources.samples.flatMap((s) => {
    const index = classIndex.get(s.classId);
    return index === undefined ? [] : [{ id: s.id, classIndex: index, split: s.split, credit: s.credit ?? null }];
  });
  return {
    projectName: sources.projectName,
    classNames,
    counts,
    images,
    runs: [...sources.runs].reverse(),
    evaluation: testEvaluation(sources),
    dataChecks: summarizeDeepCheck(sources.deepCheck),
    vectors: sources.vectors,
    featureSummary: sources.featureSummary,
    ...modelInputs(sources),
    notes: sources.notes,
    modelCard: sources.modelCard,
    level: sources.level,
    includeStudentWriting: sources.includeStudentWriting,
  };
}
