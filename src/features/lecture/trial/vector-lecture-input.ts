/** Dữ liệu thật của một dự án âm thanh / tư thế (bộ phân loại vector) → đầu vào video bài giảng (thuần, kiểm thử được). */
import type { TFunction } from 'i18next';
import type { ScoredItem } from '@/core/ml/findings';
import { importanceMap, predictVector, type TrainedVectorModel, type VectorData, type VectorEvaluation, type VectorModelSettings } from '@/core/ml/vector-classifier';
import type { TrialRecord } from '@/storage/db';
import type { ModelCardFields } from '@/storage/schemas/model-card';
import type { LectureOptions } from '../lecture-source';
import type { SampleFigure } from '../lecture-script';
import { IMPORTANCE_ITEMS, type TrialEvaluation, type TrialLectureInput } from './trial-lecture-types';
import { tabularModelText } from './tabular-lecture-input';
import { trialRuns } from './trial-runs';

/** Số mẫu ở cảnh Bước 1 (lấy lần lượt từng lớp). */
const SAMPLE_FIGURES = 4;

/** Cách đọc các con số của một loại dự án: vẽ mẫu, gọi tên từng ô, gộp các ô cùng nghĩa. */
export interface VectorDescriber {
  readonly subject: 'audio' | 'pose';
  /** Vẽ lại một mẫu từ đặc trưng gốc. */
  readonly figure: (raw: readonly number[]) => SampleFigure;
  /** Tên ô thứ j của dãy số. */
  readonly cellLabel: (j: number) => string;
  /** Các ô hiện ở cảnh "Mẫu thành dãy số" (vài ô tiêu biểu, phần còn lại ghi "…"). */
  readonly vectorCells: readonly number[];
  /** Các nhóm ô cùng nghĩa (một dải tần, một khớp): độ quan trọng tính theo nhóm. */
  readonly groups: readonly { readonly label: string; readonly indices: readonly number[] }[];
}

export interface VectorLectureState {
  readonly projectName: string;
  readonly data: VectorData;
  readonly settings: VectorModelSettings;
  /** Mô hình đang mở (null: chưa huấn luyện, đã đổi dữ liệu / cài đặt, hoặc vừa mở lại trang). */
  readonly current: TrainedVectorModel | null;
  readonly evaluation: VectorEvaluation | null;
  readonly trials: readonly TrialRecord[];
  readonly problems: readonly string[];
  readonly notes: readonly { readonly step: string; readonly text: string }[];
  readonly modelCard: ModelCardFields | null;
}

/** Mẫu Huấn luyện đầu tiên của từng lớp, lần lượt các lớp. */
function sample(data: VectorData, describe: VectorDescriber): TrialLectureInput['sample'] {
  const byClass = data.classNames.map((_, c) => data.train.raw.filter((_, i) => data.train.ys[i] === c));
  const items: { classIndex: number; figure: SampleFigure }[] = [];
  for (let round = 0; items.length < SAMPLE_FIGURES && byClass.some((list) => list.length > round); round++) {
    byClass.forEach((list, c) => {
      const raw = list[round];
      if (raw !== undefined && items.length < SAMPLE_FIGURES) items.push({ classIndex: c, figure: describe.figure(raw) });
    });
  }
  return items.length > 0 ? { show: { type: 'figures', items, classNames: data.classNames }, features: [] } : null;
}

function vector(t: TFunction, data: VectorData, describe: VectorDescriber): TrialLectureInput['vector'] {
  const raw = data.train.raw[0];
  const label = data.classNames[data.train.ys[0] ?? 0] ?? '';
  if (raw === undefined) return null;
  const cells = describe.vectorCells.filter((j) => j < raw.length).map((j) => ({ label: describe.cellLabel(j), from: null, value: raw[j] ?? 0 }));
  return { caption: t('lecture.trial.vector.caption', { context: describe.subject, name: label }), cells, total: raw.length };
}

/** Độ lớn trung bình của trọng số (trên số đã chuẩn hóa) theo các lớp, cộng trong mỗi nhóm ô. Chỉ có với hồi quy logistic. */
function importance(data: VectorData, current: TrainedVectorModel | null, describe: VectorDescriber): TrialLectureInput['importance'] {
  if (!current || current.kind !== 'logistic') return null;
  const maps = data.classNames.map((_, c) => importanceMap(current, c) ?? []);
  const weight = (j: number) => maps.reduce((sum, map) => sum + Math.abs(map[j] ?? 0), 0) / Math.max(1, maps.length);
  const items = describe.groups
    .map((g) => ({ label: g.label, value: g.indices.reduce((sum, j) => sum + weight(j), 0) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, IMPORTANCE_ITEMS);
  return { method: 'weights', items };
}

function evaluation(data: VectorData, current: TrainedVectorModel | null): TrialEvaluation | null {
  if (!current || data.test.ys.length === 0) return null;
  const items: ScoredItem[] = data.test.ys.map((actual, i) => {
    const { label, proba } = predictVector(current, { raw: data.test.raw[i] ?? [], scaled: data.test.xs[i] ?? [] });
    return { id: data.test.ids[i] ?? String(i), actual, predicted: label, confidence: proba[label] ?? 0 };
  });
  return { task: 'classification', items };
}

function prediction(t: TFunction, data: VectorData, current: TrainedVectorModel, describe: VectorDescriber): TrialLectureInput['prediction'] {
  const raw = data.test.raw[0];
  const scaled = data.test.xs[0];
  if (raw === undefined || scaled === undefined) return null;
  const { proba } = predictVector(current, { raw, scaled });
  return {
    caption: t('lecture.trial.prediction.caption', { context: describe.subject }),
    fields: [],
    figure: describe.figure(raw),
    result: { task: 'classification', classNames: data.classNames, actual: data.test.ys[0] ?? 0, probabilities: proba },
  };
}

/** Mô hình đang mở có đúng là lần chạy mới nhất trong nhật ký không (cùng cài đặt, cùng cách chia). */
function matchesLastRun(state: VectorLectureState): boolean {
  const last = state.trials.reduce<TrialRecord | null>((best, r) => (!best || r.number > best.number ? r : best), null);
  if (!last || !state.current) return false;
  const sameSettings = Object.entries(state.settings).every(([key, value]) => !(key in last.settings) || last.settings[key] === value);
  return sameSettings && last.data.train === state.data.train.ys.length && last.data.test === state.data.test.ys.length;
}

export function vectorLectureInput(t: TFunction, state: VectorLectureState, describe: VectorDescriber, options: LectureOptions): TrialLectureInput {
  const { data } = state;
  const current = matchesLastRun(state) ? state.current : null;
  return {
    subject: describe.subject,
    projectName: state.projectName,
    task: 'classification',
    classNames: data.classNames,
    target: null,
    counts: data.classNames.map((name, c) => ({ name, train: data.train.ys.filter((y) => y === c).length, test: data.test.ys.filter((y) => y === c).length })),
    problems: state.problems,
    runs: trialRuns(state.trials, (settings) => tabularModelText(t, settings)),
    evaluation: evaluation(data, current),
    sample: sample(data, describe),
    vector: vector(t, data, describe),
    importance: importance(data, current, describe),
    prediction: current ? prediction(t, data, current, describe) : null,
    notes: state.notes,
    modelCard: state.modelCard,
    level: options.level,
    includeStudentWriting: options.includeStudentWriting,
  };
}
