import { speakNumbersInText } from '@/core/lecture/vi-number-words';
import { respellWord } from './vi-respell';
import { syllablePhonemes } from './vi-syllable';

/**
 * Câu tiếng Việt → chuỗi âm vị cho giọng Piper tiếng Việt (âm vị espeak-ng), mỗi phần tử là một câu (kết thúc ở . ? !).
 * Theo cách espeak-ng chia câu và giữ dấu câu, vì giọng đã học ngắt nghỉ từ chính các dấu này.
 */

/** Dấu câu giữ lại (dính vào từ trước, như espeak). Gạch ngang dài đọc như chấm phẩy. */
const PAUSES: ReadonlyMap<string, string> = new Map([[',', ','], [';', ';'], [':', ':'], ['–', ';'], ['—', ';'], ['…', ',']]);
const SENTENCE_ENDS = new Set(['.', '?', '!']);

/** Từ (chữ, số) hoặc dấu câu; mọi ký tự khác (ngoặc, nháy, gạch nối, "/") coi như khoảng trắng. */
const TOKEN = /[\p{L}\p{N}]+|[.,;:?!…–—]/gu;

function wordPhonemes(word: string): string {
  return respellWord(word)
    .split(' ')
    .map((syllable) => syllablePhonemes(syllable))
    .filter((p): p is string => p !== null)
    .join(' ');
}

/** "72%" → "72 phần trăm" → "bảy mươi hai phần trăm": giọng máy không tự đọc được chữ số. */
function speakableText(text: string): string {
  return speakNumbersInText(text.normalize('NFC').replace(/%/g, ' phần trăm'));
}

/**
 * Có thể trả về mảng rỗng (chữ chỉ gồm dấu câu, biểu tượng cảm xúc, chữ không phải Latin): bên gọi bỏ qua, không đọc.
 * Không giới hạn độ dài câu: bộ đọc (PR5b) tự chia câu quá dài trước khi đưa vào mô hình.
 */
export function phonemizeVi(text: string): string[] {
  const sentences: string[] = [];
  let current = '';
  const close = (end: string): void => {
    const sentence = `${current.trimEnd()}${end}`;
    if (current.trim() !== '') sentences.push(sentence);
    current = '';
  };
  for (const [token] of speakableText(text).matchAll(TOKEN)) {
    if (SENTENCE_ENDS.has(token)) {
      close(token);
      continue;
    }
    const pause = PAUSES.get(token);
    if (pause !== undefined) {
      // Dấu câu dính vào từ trước; bỏ dấu ở đầu câu hoặc dấu lặp ("…,").
      if (current !== '' && !/[,;:]\s$/.test(current)) current = `${current.trimEnd()}${pause} `;
      continue;
    }
    const phonemes = wordPhonemes(token);
    if (phonemes !== '') current += `${phonemes} `;
  }
  close('');
  return sentences;
}
