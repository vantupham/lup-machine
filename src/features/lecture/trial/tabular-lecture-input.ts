/** Dữ liệu thật của một dự án bảng số → đầu vào video bài giảng (thuần, kiểm thử được). */
import type { TFunction } from 'i18next';
import type { ScoredItem } from '@/core/ml/findings';
import type { ParsedTable } from '@/core/tabular/csv';
import { predictRow, treeImportances, type Evaluation, type TrainedModel } from '@/core/tabular/models';
import type { PreparedData } from '@/core/tabular/prepare';
import type { TrialRecord } from '@/storage/db';
import type { ModelCardFields } from '@/storage/schemas/model-card';
import type { TabularConfig } from '@/storage/schemas/tabular';
import type { LectureOptions } from '../lecture-source';
import type { ClassCount, VectorCell } from '../lecture-script';
import { REGRESSION_POINTS, SAMPLE_COLUMNS, SAMPLE_ROWS, VECTOR_CELLS, type TrialEvaluation, type TrialLectureInput, type TrialRun } from './trial-lecture-types';
import { trialRuns } from './trial-runs';

export interface TabularLectureState {
  readonly projectName: string;
  readonly table: ParsedTable;
  readonly config: TabularConfig;
  readonly data: PreparedData;
  /** Mô hình đang mở (null: chưa huấn luyện hoặc đã đổi dữ liệu / cài đặt). */
  readonly current: TrainedModel | null;
  readonly evaluation: Evaluation | null;
  readonly trials: readonly TrialRecord[];
  /** Cảnh báo của trợ lý soát dữ liệu, đã thành câu. */
  readonly problems: readonly string[];
  readonly notes: readonly { readonly step: string; readonly text: string }[];
  readonly modelCard: ModelCardFields | null;
}

/** Tên mô hình và cài đặt chính của một lần chạy bảng số. */
export function tabularModelText(t: TFunction, settings: TrialRecord['settings']): { readonly model: string; readonly detail: string } {
  const kind = String(settings['kind'] ?? '');
  const model = t(`lecture.trial.models.${kind}`, { defaultValue: kind });
  const setting = kind === 'logistic' ? 'c' : kind === 'tree' ? 'maxDepth' : kind === 'knn' || kind === 'knn-regression' ? 'k' : null;
  const value = setting ? settings[setting] : undefined;
  return { model, detail: setting && value !== undefined ? t(`lecture.trial.settings.${setting}`, { value }) : '' };
}

function counts(data: PreparedData): ClassCount[] {
  if (data.task === 'regression') return [{ name: data.target, train: data.train.y.length, test: data.test.y.length }];
  return data.classNames.map((name, c) => ({ name, train: data.train.y.filter((y) => y === c).length, test: data.test.y.filter((y) => y === c).length }));
}

/** Vài dòng Huấn luyện đầu tiên (dòng máy thật sự học, không lấy dòng bị bỏ vì thiếu giá trị). */
function sample(state: TabularLectureState): TrialLectureInput['sample'] {
  const { table, config, data } = state;
  const shown = [...config.features.slice(0, SAMPLE_COLUMNS - 1), config.target];
  const index = shown.map((name) => table.headers.indexOf(name));
  if (index.some((i) => i < 0) || table.rows.length === 0) return null;
  return {
    show: { type: 'table', columns: shown, rows: data.train.rowNumbers.slice(0, SAMPLE_ROWS).map((n) => index.map((i) => table.rows[n - 1]?.[i] ?? '')) },
    features: config.features,
  };
}

function vector(t: TFunction, language: string, data: PreparedData): TrialLectureInput['vector'] {
  const raw = data.train.raw[0];
  const scaled = data.train.scaled[0];
  if (!raw || !scaled) return null;
  // Cột chữ thành các cột 0/1 (giá trị máy dùng chính là giá trị gốc): chỉ ghi giá trị gốc cho cột số.
  const isNumeric = data.encoders.flatMap((e) => (e.kind === 'numeric' ? [true] : e.categories.map(() => false)));
  const cells: VectorCell[] = data.featureNames.slice(0, VECTOR_CELLS).map((label, j) => ({
    label,
    from: isNumeric[j] ? (raw[j] ?? 0).toLocaleString(language, { maximumFractionDigits: 2 }) : null,
    value: scaled[j] ?? 0,
  }));
  return { caption: t('lecture.trial.rowCaption', { row: data.train.rowNumbers[0] ?? 1 }), cells, total: data.featureNames.length };
}

/** Thang đo của từng cột sau mã hóa: cột số là độ lệch chuẩn, cột 0/1 là 1 (để so trọng số hồi quy tuyến tính). */
function featureScales(data: PreparedData): number[] {
  return data.encoders.flatMap((e) => (e.kind === 'numeric' ? [e.std] : e.categories.map(() => 1)));
}

function importance(data: PreparedData, current: TrainedModel | null): TrialLectureInput['importance'] {
  if (!current) return null;
  const named = (values: readonly number[]) => data.featureNames.map((label, j) => ({ label, value: Math.abs(values[j] ?? 0) }));
  if (current.kind === 'tree') {
    const values = treeImportances(current);
    return values ? { method: 'tree', items: named(values) } : null;
  }
  if (current.kind === 'logistic') {
    const rows = current.model.weights;
    const mean = data.featureNames.map((_, j) => rows.reduce((s, w) => s + Math.abs(w[j] ?? 0), 0) / Math.max(1, rows.length));
    return { method: 'weights', items: named(mean) };
  }
  if (current.kind === 'linear') {
    const scales = featureScales(data);
    return { method: 'weights', items: named(current.model.weights.map((w, j) => w * (scales[j] ?? 1))) };
  }
  return null;
}

function rowOf(split: PreparedData['test'], i: number) {
  return { raw: split.raw[i] ?? [], scaled: split.scaled[i] ?? [] };
}

function evaluation(data: PreparedData, current: TrainedModel | null, result: Evaluation | null): TrialEvaluation | null {
  if (!current || !result || data.test.y.length === 0) return null;
  if (result.task === 'classification') {
    const items: ScoredItem[] = data.test.y.map((actual, i) => {
      const predicted = result.testPredictions[i] ?? 0;
      const proba = predictRow(current, rowOf(data.test, i)).proba ?? [];
      return { id: `row-${data.test.rowNumbers[i] ?? i}`, actual, predicted, confidence: proba[predicted] ?? 0 };
    });
    return { task: 'classification', items };
  }
  const points = data.test.y.map((actual, i) => ({ actual, predicted: result.testPredictions[i] ?? Number.NaN }));
  const errors = points.map((p) => Math.abs(p.actual - p.predicted)).filter(Number.isFinite);
  // Bảng lớn: vẽ tối đa REGRESSION_POINTS chấm cách đều (R² và sai số vẫn tính trên mọi dòng).
  const step = Math.max(1, Math.ceil(points.length / REGRESSION_POINTS));
  const shown = points.filter((_, i) => i % step === 0);
  return { task: 'regression', points: shown, r2: result.test.r2, mae: errors.length > 0 ? errors.reduce((s, e) => s + e, 0) / errors.length : null };
}

function prediction(t: TFunction, state: TabularLectureState): TrialLectureInput['prediction'] {
  const { data, current, table, config } = state;
  if (!current || data.test.y.length === 0) return null;
  const rowNumber = data.test.rowNumbers[0] ?? 1;
  const cells = table.rows[rowNumber - 1] ?? [];
  const fields = config.features.slice(0, VECTOR_CELLS).map((name) => ({ label: name, value: cells[table.headers.indexOf(name)] ?? '' }));
  const caption = t('lecture.trial.rowCaption', { row: rowNumber });
  const actual = data.test.y[0] ?? 0;
  const predicted = predictRow(current, rowOf(data.test, 0));
  if (data.task === 'regression') return { caption, fields, result: { task: 'regression', target: data.target, actual, predicted: predicted.value } };
  return { caption, fields, result: { task: 'classification', classNames: data.classNames, actual, probabilities: predicted.proba ?? data.classNames.map((_, c) => (c === predicted.value ? 1 : 0)) } };
}

/** Mô hình đang mở có đúng là lần chạy mới nhất trong nhật ký không (cùng loại mô hình và cài đặt). */
function matchesLastRun(runs: readonly TrialRun[], state: TabularLectureState): boolean {
  const last = state.trials.reduce<TrialRecord | null>((best, r) => (!best || r.number > best.number ? r : best), null);
  if (!last || runs.length === 0 || !state.current) return false;
  const sameSettings = Object.entries(state.config.model).every(([key, value]) => !(key in last.settings) || last.settings[key] === value);
  const sameColumns = last.settings['target'] === state.config.target && last.settings['features'] === state.config.features.join(', ');
  return sameSettings && sameColumns && last.data.train === state.data.train.y.length && last.data.test === state.data.test.y.length;
}

export function tabularLectureInput(t: TFunction, language: string, state: TabularLectureState, options: LectureOptions): TrialLectureInput {
  const { data } = state;
  const runs = trialRuns(state.trials, (settings) => tabularModelText(t, settings));
  // Các cảnh dùng mô hình (đánh giá, cột quan trọng, thử dòng mới) chỉ có khi mô hình đang mở là lần chạy cuối.
  const current = matchesLastRun(runs, state) ? state.current : null;
  return {
    subject: 'tabular',
    projectName: state.projectName,
    task: data.task,
    classNames: data.task === 'classification' ? data.classNames : [],
    target: data.target,
    counts: counts(data),
    problems: state.problems,
    runs,
    evaluation: evaluation(data, current, current ? state.evaluation : null),
    sample: sample(state),
    vector: vector(t, language, data),
    importance: importance(data, current),
    prediction: current ? prediction(t, { ...state, current }) : null,
    notes: state.notes,
    modelCard: state.modelCard,
    level: options.level,
    includeStudentWriting: options.includeStudentWriting,
  };
}
