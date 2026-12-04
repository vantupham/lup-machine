/**
 * Thẻ kết quả (ảnh vuông để đăng mạng xã hội): chữ trên thẻ. Chỉ có tên lớp, điểm trên tập Kiểm tra và số mẫu,
 * KHÔNG có tên dự án (có thể chứa họ tên học sinh) và không có ảnh / dữ liệu nào của học sinh.
 */
import type { TFunction } from 'i18next';
import { floorPercent } from '@/core/percent';

export interface ResultCardData {
  readonly classNames: readonly string[];
  /** accuracy: tỉ lệ đúng (0–1); r2: hệ số R² của bài toán dự đoán số. */
  readonly metric: 'accuracy' | 'r2';
  readonly testScore: number;
  readonly trainCount: number;
  readonly testCount: number;
}

export interface ResultCardText {
  readonly kicker: string;
  readonly headline: string;
  /** Con số lớn: "72%" hoặc "0,81". */
  readonly score: string;
  readonly scoreLabel: string;
  readonly counts: string;
  readonly tryIt: string;
}

/** Quá nhiều lớp thì chỉ ghi 3 lớp đầu + "và N lớp khác" để tiêu đề không tràn thẻ. */
export const MAX_LISTED_CLASSES = 4;
const LISTED_WHEN_TRUNCATED = 3;

function classList(t: TFunction, language: string, names: readonly string[]): string {
  const format = (items: readonly string[]) => new Intl.ListFormat(language, { type: 'conjunction' }).format(items);
  if (names.length <= MAX_LISTED_CLASSES) return format(names);
  const shown = names.slice(0, LISTED_WHEN_TRUNCATED);
  return t('resultCard.more', { list: shown.join(', '), count: names.length - shown.length });
}

/** Thẻ chỉ có nghĩa khi có điểm trên tập Kiểm tra (dữ liệu máy chưa thấy) và có ít nhất một lớp / mục tiêu. */
export function canMakeResultCard(data: { readonly testScore: number | null | undefined; readonly testCount: number }): boolean {
  return typeof data.testScore === 'number' && Number.isFinite(data.testScore) && data.testCount > 0;
}

export function resultCardText(t: TFunction, language: string, data: ResultCardData): ResultCardText {
  const isAccuracy = data.metric === 'accuracy';
  const count = (n: number) => n.toLocaleString(language);
  return {
    kicker: t('resultCard.kicker'),
    headline: isAccuracy ? t('resultCard.headline', { classes: classList(t, language, data.classNames) }) : t('resultCard.headlineRegression'),
    // Làm tròn xuống: không bao giờ hiện 100% khi máy chưa đúng hết.
    score: isAccuracy ? `${floorPercent(data.testScore)}%` : data.testScore.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    scoreLabel: t(isAccuracy ? 'resultCard.accuracyLabel' : 'resultCard.r2Label'),
    counts: t('resultCard.counts', { train: count(data.trainCount), test: count(data.testCount) }),
    tryIt: t('resultCard.tryIt'),
  };
}
