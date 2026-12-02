import { chunkSentence, chunkSentences, MAX_SYMBOLS_PER_CHUNK } from './chunk-sentences';
import { phonemizeVi } from './vi-g2p';

const len = (s: string): number => Array.from(s).length;

describe('chunkSentence', () => {
  test('câu ngắn giữ nguyên', () => {
    expect(chunkSentence('bˈaː lˈəːɜp.')).toEqual(['bˈaː lˈəːɜp.']);
  });

  test('ưu tiên cắt sau dấu phẩy, dấu vẫn ở cuối đoạn trước', () => {
    expect(chunkSentence('aa bb, cc dd; ee ff.', 12)).toEqual(['aa bb,', 'cc dd;', 'ee ff.']);
    // Gộp các mệnh đề ngắn liền nhau khi còn chỗ.
    expect(chunkSentence('aa, bb, cc dd ee.', 10)).toEqual(['aa, bb,', 'cc dd ee.']);
  });

  test('mệnh đề vẫn quá dài thì cắt ở khoảng trắng giữa các từ', () => {
    expect(chunkSentence('aa bb cc dd ee', 5)).toEqual(['aa bb', 'cc dd', 'ee']);
  });

  test('một từ dài hơn giới hạn vẫn là một đoạn (không cắt giữa từ)', () => {
    expect(chunkSentence('aaaaaaaa bb', 5)).toEqual(['aaaaaaaa', 'bb']);
  });

  test('câu lời giảng rất dài: mọi đoạn ≤ giới hạn và ghép lại đủ nội dung', () => {
    const words = Array.from({ length: 120 }, (_, i) => (i % 7 === 6 ? 'lá khỏe,' : 'lá khỏe')).join(' ');
    const [sentence = ''] = phonemizeVi(`${words}.`);
    const chunks = chunkSentences([sentence]);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => len(c) <= MAX_SYMBOLS_PER_CHUNK)).toBe(true);
    expect(chunks.join(' ')).toBe(sentence);
  });
});
