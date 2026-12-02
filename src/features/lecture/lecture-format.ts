import type { TFunction } from 'i18next';
import { decimalToWords, speakNumbersInText } from '@/core/lecture/vi-number-words';
import type { NarrationLine } from './lecture-script';

/** Một giá trị điền vào mẫu câu: dạng hiển thị và dạng đọc. */
export interface Spoken {
  readonly display: string;
  readonly spoken: string;
}

export type LineVars = Readonly<Record<string, string | number | Spoken>>;

export interface LectureFormat {
  count(n: number): Spoken;
  /** Tỉ lệ 0–1 → phần trăm, tối đa `digits` chữ số thập phân (lời đọc có thể làm tròn hơn, xem `plainSpeech`). */
  percent(fraction: number, digits?: number): Spoken;
  /** Tỉ lệ 0–1 → "khoảng n trên 10" cho dễ hình dung (số nguyên 0–10). */
  tenths(fraction: number): Spoken;
  /** Số thập phân bất kỳ (sai số, tốc độ học). */
  decimal(value: number, digits: number): Spoken;
  /** Chênh lệch hai tỉ lệ tính bằng điểm phần trăm. */
  points(fraction: number): Spoken;
  /** Tên riêng có chữ số: hiển thị nguyên dạng, đọc theo cách viết riêng cho tiếng Việt. */
  term(display: string, viSpoken: string): Spoken;
  list(items: readonly string[]): string;
  line(key: string, vars?: LineVars): NarrationLine;
}

export interface FormatOptions {
  /**
   * Mức Khám phá: lời đọc làm tròn phần trăm về số nguyên ("bảy mươi hai phần trăm") cho dễ nghe,
   * phụ đề vẫn giữ số chính xác (72,2%).
   */
  readonly plainSpeech?: boolean;
}

export function lectureFormat(t: TFunction, language: string, options: FormatOptions = {}): LectureFormat {
  const isVietnamese = language.startsWith('vi');
  const spoken = (display: string, words: () => string): Spoken => ({ display, spoken: isVietnamese ? words() : display });

  /** Làm tròn MỘT lần rồi suy ra cả hai dạng, để chữ trên hình và lời đọc luôn cùng một số. */
  const number = (value: number, digits: number, suffix = '', spokenSuffix = ''): Spoken => {
    if (!Number.isFinite(value)) {
      const unknown = t('lecture.unknown');
      return { display: unknown, spoken: unknown };
    }
    const rounded = Number(value.toFixed(digits));
    const display = `${rounded.toLocaleString(language, { maximumFractionDigits: digits })}${suffix}`;
    const plain = String(rounded).includes('e') ? rounded.toFixed(digits) : String(rounded);
    return spoken(display, () => `${decimalToWords(plain)}${spokenSuffix}`);
  };

  const pick = (vars: LineVars, field: keyof Spoken) =>
    Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, typeof v === 'object' ? v[field] : v]));

  return {
    count: (n) => number(n, 0),
    percent: (fraction, digits = 1) => {
      const value = fraction * 100;
      const exact = number(value, digits, '%', ' phần trăm');
      // Chỉ làm tròn khi kết quả vẫn nằm hẳn giữa 0 và 100: không bao giờ đọc "một trăm phần trăm" cho 99,7%
      // (máy chưa chắc tuyệt đối) hay "không phần trăm" cho 0,4%, cùng quy tắc với confidenceDigits.
      const rounded = Math.round(value);
      const canRound = options.plainSpeech && ((rounded > 0 && rounded < 100) || rounded === value);
      return canRound ? { display: exact.display, spoken: number(value, 0, '%', ' phần trăm').spoken } : exact;
    },
    tenths: (fraction) => number(Number.isFinite(fraction) ? Math.min(10, Math.max(0, Math.round(fraction * 10))) : Number.NaN, 0),
    decimal: (value, digits) => number(value, digits),
    points: (fraction) => number(fraction * 100, 1),
    term: (display, viSpoken) => spoken(display, () => viSpoken),
    list: (items) => new Intl.ListFormat(language, { type: 'conjunction' }).format(items),
    line: (key, vars = {}) => {
      const display = t(key, pick(vars, 'display'));
      return { display, spoken: isVietnamese ? speakNumbersInText(t(key, pick(vars, 'spoken'))) : display };
    },
  };
}
