import { parseSyllable } from './vi-syllable';

/**
 * Viết lại từ nước ngoài bằng chữ Việt trước khi chuyển âm. Giọng máy chỉ học giọng đọc tiếng Việt,
 * nên âm tiếng Anh (ɪ, ʌ, əʊ…) đọc không rõ; đọc "pích xeo" thay cho "pixel" nghe tự nhiên hơn với học sinh.
 * Khóa viết thường. Từ không có ở đây và không phải âm tiết tiếng Việt thì đánh vần từng chữ cái.
 */
const LEXICON: ReadonlyMap<string, string> = new Map(Object.entries({
  ai: 'ây ai',
  alpha: 'an pha',
  batch: 'bát',
  bayes: 'bây',
  bit: 'bít',
  bits: 'bít',
  cam: 'cam',
  cnn: 'xê en en',
  colab: 'cô láp',
  cosine: 'cô sin',
  cpu: 'xê pê u',
  csv: 'xê ét vê',
  epoch: 'ê pốc',
  epochs: 'ê pốc',
  gpu: 'giê pê u',
  hz: 'héc',
  imagenet: 'i mếch nét',
  jpeg: 'giây pếch',
  kb: 'ki lô bai',
  logistic: 'lô gít tích',
  logit: 'lô git',
  logits: 'lô git',
  loss: 'lốt',
  lup: 'lúp',
  mb: 'mê ga bai',
  mobilenet: 'mô bai nét',
  mobilenetv2: 'mô bai nét vê hai',
  mp4: 'em pê bốn',
  naive: 'nai ív',
  pca: 'pê xê a',
  pixel: 'pích xeo',
  pixels: 'pích xeo',
  png: 'pê en giê',
  rgb: 'e rờ giê bê',
  softmax: 'xóp mắc',
  test: 'tét',
  train: 'trên',
  vector: 'véc tơ',
  video: 'vi đê ô',
  webcam: 'oép cam',
}));

/** Tên chữ cái để đánh vần, theo cách đọc phổ thông trong lớp học. */
const LETTERS: ReadonlyMap<string, string> = new Map(Object.entries({
  a: 'a', b: 'bê', c: 'xê', d: 'dê', đ: 'đê', e: 'e', f: 'ép', g: 'giê', h: 'hát', i: 'i', j: 'gi',
  k: 'ca', l: 'e lờ', m: 'em', n: 'en', o: 'o', p: 'pê', q: 'qui', r: 'e rờ', s: 'ét', t: 'tê', u: 'u',
  v: 'vê', w: 'đáp bờ liu', x: 'ích', y: 'i', z: 'dét',
}));

const DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'] as const;

function spell(word: string): string {
  return Array.from(word.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC'))
    .map((ch) => (/\d/.test(ch) ? DIGITS[Number(ch)] : LETTERS.get(ch)))
    .filter((part): part is string => part !== undefined)
    .join(' ');
}

/**
 * Một từ (đã tách theo khoảng trắng, chỉ gồm chữ và số) → các âm tiết tiếng Việt cách nhau bằng dấu cách.
 * Giữ nguyên chữ hoa/thường của âm tiết tiếng Việt để nhận ra từ hư ("Và" đầu câu vẫn là "và").
 */
export function respellWord(word: string): string {
  const lower = word.toLowerCase();
  return LEXICON.get(lower) ?? (isVietnameseSyllable(word) ? lower : spell(lower));
}

function isVietnameseSyllable(word: string): boolean {
  // Viết hoa toàn bộ, từ hai chữ trở lên ("SVM"): là chữ viết tắt, đánh vần.
  const isAcronym = word.length > 1 && word === word.toUpperCase() && /\p{Lu}/u.test(word);
  return !isAcronym && /^\p{L}+$/u.test(word) && parseSyllable(word.toLowerCase()) !== null;
}

/** Từ sẽ bị đánh vần từng chữ (không phải tiếng Việt, không có trong bảng viết lại). */
export function isSpelledOut(word: string): boolean {
  return !LEXICON.has(word.toLowerCase()) && !isVietnameseSyllable(word);
}
