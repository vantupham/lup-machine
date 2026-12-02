import reference from '../../../tests/fixtures/espeak-vi-reference.json';
import { parseSyllable, syllablePhonemes } from './vi-syllable';

/**
 * Dữ liệu tham chiếu lấy mọi từ trong vi.json và lưới âm tiết (phụ âm đầu × vần × thanh).
 * Từ toàn chữ ASCII mà không phải âm tiết tiếng Việt ("pandas", "csv") được bỏ qua:
 * espeak đọc chúng theo tiếng Anh, còn ta viết lại bằng chữ Việt (vi-respell) trước khi chuyển âm.
 */
const SYLLABLES = reference.syllables
  .map(([word = '', phonemes = '']) => [word, phonemes] as const)
  .filter(([word]) => /[^ -~]/u.test(word) || parseSyllable(word) !== null);

describe('âm vị một âm tiết tiếng Việt (so với espeak-ng)', () => {
  test('khớp đúng từng ký hiệu với espeak-ng trên mọi âm tiết tham chiếu', () => {
    const misses = SYLLABLES.filter(([word, expected]) => syllablePhonemes(word) !== expected).map(
      ([word, expected]) => `${word}: ${String(syllablePhonemes(word))} ≠ ${expected}`,
    );
    expect(SYLLABLES.length).toBeGreaterThan(4500);
    expect(misses).toEqual([]);
  });

  test.each([
    ['khuyến', 'xwˈiɛɜn'],
    ['được', 'ɗˌyə6c'],
    ['ảnh', 'ˈe-4ɲ'],
    ['học', 'hˈɔ6k'],
    ['quốc', 'kˈuəɜc'],
    ['câu', 'kˈə1w'],
    ['bẫy', 'bˈəɪ5'],
    ['tọa', 't̪ˈoaː6'],
    ['giữa', 'zˈyə5'],
    ['Nghiêng', 'ŋˈiɛŋ'],
  ])('%s → %s', (word, expected) => {
    expect(syllablePhonemes(word)).toBe(expected);
  });

  test.each([
    // Dấu đặt kiểu cũ (trên o/u của âm đệm) và kiểu mới (trên nguyên âm chính) đọc như nhau,
    // trừ "tọa": espeak đọc riêng khi dấu nặng nằm trên chữ o.
    ['hòa', 'hoà', 'hwˈaː2'],
    ['khỏe', 'khoẻ', 'xwˈɛ4'],
    ['thủy', 'thuỷ', 'twˈi4'],
    ['quạ', 'quạ', 'kwˈaː6'],
    ['thuở', 'thuở', 'twˈəː4'],
  ])('%s và %s → %s', (oldStyle, newStyle, expected) => {
    expect(syllablePhonemes(oldStyle)).toBe(expected);
    expect(syllablePhonemes(newStyle)).toBe(expected);
  });

  test('dấu nặng trên âm đệm o ("tọa") khác dấu trên nguyên âm chính ("toạ")', () => {
    expect(syllablePhonemes('tọa')).toBe('t̪ˈoaː6');
    expect(syllablePhonemes('toạ')).toBe('t̪wˈaː6');
  });

  test('khóa có sẵn của Object không được coi là vần hay dấu', () => {
    expect(parseSyllable('constructor')).toBeNull();
    expect(parseSyllable('aconstructor')).toBeNull();
  });

  test.each(['epoch', 'test', 'xyz', 'bàá', 'a1'])('không phải âm tiết tiếng Việt: %s', (word) => {
    expect(parseSyllable(word.toLowerCase())).toBeNull();
  });
});
