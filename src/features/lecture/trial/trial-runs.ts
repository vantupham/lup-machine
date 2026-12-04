import type { TrialRecord } from '@/storage/db';
import type { TrialRun } from './trial-lecture-types';

/**
 * Nhật ký thí nghiệm (kho trả về lần mới nhất trước) → các lần chạy theo thứ tự thời gian,
 * kèm tên mô hình và cài đặt chính đã thành chữ (mỗi loại dự án tự đặt tên mô hình của mình).
 */
export function trialRuns(trials: readonly TrialRecord[], describe: (settings: TrialRecord['settings']) => { readonly model: string; readonly detail: string }): TrialRun[] {
  return [...trials]
    .sort((a, b) => a.number - b.number)
    .map((trial) => ({
      number: trial.number,
      metric: trial.metric,
      train: trial.scores.train,
      test: trial.scores.test,
      ...describe(trial.settings),
      guess: trial.guess ?? null,
      conclusion: trial.conclusion ?? null,
    }));
}
