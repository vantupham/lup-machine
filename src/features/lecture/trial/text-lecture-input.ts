/** Dữ liệu thật của một dự án văn bản → đầu vào video bài giảng (thuần, kiểm thử được). */
import type { TFunction } from 'i18next';
import type { ScoredItem } from '@/core/ml/findings';
import { encodeText, predictProbaText, topTerms, type TextData, type TextEvaluation, type TrainedText } from '@/core/text/text-model';
import type { TrialRecord } from '@/storage/db';
import type { ModelCardFields } from '@/storage/schemas/model-card';
import type { TextConfig } from '@/storage/schemas/text';
import type { LectureOptions } from '../lecture-source';
import type { VectorCell } from '../lecture-script';
import { IMPORTANCE_ITEMS, VECTOR_CELLS, type TrialEvaluation, type TrialLectureInput } from './trial-lecture-types';
import { trialRuns } from './trial-runs';

/** Số câu mẫu ở cảnh Bước 1 (lấy lần lượt từng lớp). */
const SAMPLE_SENTENCES = 4;

export interface TextLectureState {
  readonly projectName: string;
  readonly config: TextConfig;
  readonly data: TextData;
  /** Mô hình đang mở (null: chưa huấn luyện hoặc đã đổi dữ liệu / cài đặt). */
  readonly current: TrainedText | null;
  readonly evaluation: TextEvaluation | null;
  readonly trials: readonly TrialRecord[];
  readonly problems: readonly string[];
  readonly notes: readonly { readonly step: string; readonly text: string }[];
  readonly modelCard: ModelCardFields | null;
}

/** Tên mô hình và cài đặt chính của một lần chạy văn bản. */
export function textModelText(t: TFunction, settings: TrialRecord['settings']): { readonly model: string; readonly detail: string } {
  const kind = String(settings['kind'] ?? '');
  const model = t(`lecture.trial.models.${kind}`, { defaultValue: kind });
  const setting = kind === 'logistic' ? 'c' : kind === 'naive-bayes' ? 'alpha' : null;
  const value = setting ? settings[setting] : undefined;
  return { model, detail: setting && value !== undefined ? t(`lecture.trial.settings.${setting}`, { value }) : '' };
}

/** Câu Huấn luyện đầu tiên của từng lớp, lần lượt các lớp (đủ đa dạng trong vài thẻ). */
function sample(data: TextData): TrialLectureInput['sample'] {
  const byClass = data.classNames.map((_, c) => data.train.texts.filter((_, i) => data.train.y[i] === c));
  const items: { classIndex: number; text: string }[] = [];
  for (let round = 0; items.length < SAMPLE_SENTENCES && byClass.some((list) => list.length > round); round++) {
    byClass.forEach((list, c) => {
      const text = list[round];
      if (text !== undefined && items.length < SAMPLE_SENTENCES) items.push({ classIndex: c, text });
    });
  }
  return items.length > 0 ? { show: { type: 'text', items, classNames: data.classNames }, features: [] } : null;
}

/** Câu Huấn luyện đầu tiên thành túi từ: mỗi âm tiết (cụm âm tiết) của câu và số lần nó xuất hiện. */
function vector(data: TextData): TrialLectureInput['vector'] {
  const text = data.train.texts[0];
  if (text === undefined) return null;
  const { counts } = encodeText(data, text);
  const cells: VectorCell[] = counts
    .map((value, j) => ({ label: `“${data.vocab.terms[j] ?? ''}”`, from: null, value }))
    .filter((cell) => cell.value > 0)
    .slice(0, VECTOR_CELLS);
  return { caption: text, cells, total: data.vocab.terms.length };
}

/** Các từ nghiêng về từng lớp rõ nhất (lần lượt các lớp), kèm tên lớp. */
function importance(data: TextData, current: TrainedText | null): TrialLectureInput['importance'] {
  if (!current) return null;
  const per = Math.max(1, Math.ceil(IMPORTANCE_ITEMS / Math.max(1, data.classNames.length)));
  const items = data.classNames.flatMap((name, c) => topTerms(current, data, c, per).map((term) => ({ label: `“${term.term}” · ${name}`, value: term.value })));
  return { method: 'words', items };
}

function evaluation(data: TextData, current: TrainedText | null, result: TextEvaluation | null): TrialEvaluation | null {
  if (!current || !result || data.test.y.length === 0) return null;
  const items: ScoredItem[] = data.test.y.map((actual, i) => {
    const predicted = result.testPredictions[i] ?? 0;
    const proba = predictProbaText(current, encodeText(data, data.test.texts[i] ?? ''));
    return { id: `sentence-${data.test.rowNumbers[i] ?? i}`, actual, predicted, confidence: proba[predicted] ?? 0 };
  });
  return { task: 'classification', items };
}

function prediction(data: TextData, current: TrainedText): TrialLectureInput['prediction'] {
  const text = data.test.texts[0];
  if (text === undefined) return null;
  const probabilities = predictProbaText(current, encodeText(data, text));
  return { caption: text, fields: [], result: { task: 'classification', classNames: data.classNames, actual: data.test.y[0] ?? 0, probabilities } };
}

/** Mô hình đang mở có đúng là lần chạy mới nhất trong nhật ký không (cùng cài đặt, cùng cách chia). */
function matchesLastRun(state: TextLectureState): boolean {
  const last = state.trials.reduce<TrialRecord | null>((best, r) => (!best || r.number > best.number ? r : best), null);
  if (!last || !state.current) return false;
  const expected: Record<string, string | number> = { ...state.config.model, maxN: state.config.maxN };
  const sameSettings = Object.entries(expected).every(([key, value]) => !(key in last.settings) || last.settings[key] === value);
  return sameSettings && last.data.train === state.data.train.y.length && last.data.test === state.data.test.y.length;
}

export function textLectureInput(t: TFunction, state: TextLectureState, options: LectureOptions): TrialLectureInput {
  const { data } = state;
  const current = matchesLastRun(state) ? state.current : null;
  return {
    subject: 'text',
    projectName: state.projectName,
    task: 'classification',
    classNames: data.classNames,
    target: null,
    counts: data.classNames.map((name, c) => ({ name, train: data.train.y.filter((y) => y === c).length, test: data.test.y.filter((y) => y === c).length })),
    problems: state.problems,
    runs: trialRuns(state.trials, (settings) => textModelText(t, settings)),
    evaluation: evaluation(data, current, current ? state.evaluation : null),
    sample: sample(data),
    vector: vector(data),
    importance: importance(data, current),
    prediction: current ? prediction(data, current) : null,
    notes: state.notes,
    modelCard: state.modelCard,
    level: options.level,
    includeStudentWriting: options.includeStudentWriting,
  };
}
