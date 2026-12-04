import reference from '../../../tests/fixtures/espeak-vi-reference.json';
import voice from './vi_VN-csa-voice-piper-v3-medium.onnx.json';
import { type PhonemeIdMap, sentenceToIds } from './piper-ids';
import { phonemizeVi } from './vi-g2p';
import { respellWord } from './vi-respell';
import { syllablePhonemes } from './vi-syllable';

const SENTENCES = reference.sentences.map(([text, sentences]) => [String(text), [sentences ?? []].flat().map(String)] as const);
const ID_MAP = voice.phoneme_id_map as PhonemeIdMap;

/** Câu chỉ gồm từ tiếng Việt: từ nước ngoài ta cố ý đọc khác espeak (viết lại bằng chữ Việt). */
const isPlainVietnamese = (text: string): boolean =>
  Array.from(text.matchAll(/[\p{L}\p{N}]+/gu)).every(([w]) => respellWord(w) === w.toLowerCase());

describe('phonemizeVi: câu lời giảng → âm vị (so với espeak-ng)', () => {
  test('khớp espeak-ng trên mọi câu lời giảng tiếng Việt', () => {
    const plain = SENTENCES.filter(([text]) => isPlainVietnamese(text));
    const misses = plain
      .filter(([text, expected]) => JSON.stringify(phonemizeVi(text)) !== JSON.stringify(expected))
      .map(([text, expected]) => ({ text, got: phonemizeVi(text), expected }));
    expect(plain.length).toBeGreaterThan(140);
    expect(misses).toEqual([]);
  });

  test('chia câu ở . ? ! và giữ dấu câu như espeak', () => {
    expect(phonemizeVi('Máy đoán gì? Lá khỏe! Ảnh lạ – rất khó.')).toEqual([
      'mˈaɜj ɗwˈaːɜn zˈi2?',
      'lˈaːɜ xwˈɛ4!',
      'ˈe-4ɲ lˈaː6; zˈəɜt̪ xˈɔɜ.',
    ]);
  });

  test('đọc số và phần trăm bằng chữ', () => {
    expect(phonemizeVi('Đúng 72,5%.')).toEqual(phonemizeVi('Đúng bảy mươi hai phẩy năm phần trăm.'));
  });

  test('bỏ ngoặc, nháy, gạch nối; câu không có dấu kết thúc vẫn được giữ', () => {
    expect(phonemizeVi('Lá "khỏe" (ảnh) và lá-đậu')).toEqual([
      `lˈaːɜ xwˈɛ4 ˈe-4ɲ vˌaː2 lˈaːɜ ɗˈə6w`,
    ]);
    expect(phonemizeVi('  ')).toEqual([]);
    expect(phonemizeVi(', , .')).toEqual([]);
  });

  test('tên tự do trùng khóa có sẵn của Object không sinh rác', () => {
    for (const word of ['constructor', 'toString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf']) {
      const [sentence = ''] = phonemizeVi(`Lớp ${word}.`);
      expect(sentence).not.toMatch(/function|native|object/i);
      expect(sentence).toBe(`lˈəːɜp ${phonemizeVi(respellWord(word))[0] ?? ''}.`);
    }
  });

  test('biểu tượng cảm xúc, chữ không phải Latin: bỏ qua, không lỗi', () => {
    expect(phonemizeVi('😀 Ａ α')).toEqual([]);
    expect(phonemizeVi('Lá 😀 khỏe')).toEqual(phonemizeVi('Lá khỏe'));
  });

  test('từ nước ngoài đọc theo cách viết lại bằng chữ Việt', () => {
    expect(phonemizeVi('MobileNetV2')).toEqual(phonemizeVi('mô bai nét vê hai'));
    expect(phonemizeVi('PCA')).toEqual(phonemizeVi('pê xê a'));
  });
});

describe('respellWord', () => {
  test.each([
    ['epoch', 'ê pốc'],
    ['Pixel', 'pích xeo'],
    ['SVM', 'ét vê em'],
    ['Lớp', 'lớp'],
    ['abc2', 'a bê xê hai'],
    ['Zz', 'dét dét'],
  ])('%s → %s', (word, expected) => {
    expect(respellWord(word)).toBe(expected);
  });

  test('mọi cách viết lại đều là âm tiết tiếng Việt đọc được', () => {
    const words = ['ai', 'epoch', 'mobilenetv2', 'softmax', 'webcam', 'jpeg', 'rgb', 'mb', 'video', 'vector', ...'abcdefghijklmnopqrstuvwxyz'];
    const unreadable = words.flatMap((w) => respellWord(w).split(' ')).filter((s) => syllablePhonemes(s) === null);
    expect(unreadable).toEqual([]);
  });
});

describe('sentenceToIds: âm vị → đầu vào mô hình Piper', () => {
  test('trùng từng số với piper-phonemize cho một câu lời giảng thật', () => {
    const [sentence] = phonemizeVi('Lớp gỉ sắt khó nhất: máy chỉ nhận ra một nửa số ảnh, thường nhầm sang đốm góc.');
    // Dãy id do piper-phonemize (espeak-ng) sinh ra cho đúng câu này, ghi lại lúc khảo sát PR5.
    const expected = [
      1, 0, 24, 0, 120, 0, 59, 0, 122, 0, 62, 0, 28, 0, 3, 0, 38, 0, 120, 0, 21, 0, 134, 0, 3, 0, 31, 0, 120, 0, 14, 0, 62, 0, 32,
      0, 142, 0, 3, 0, 36, 0, 120, 0, 54, 0, 62, 0, 3, 0, 82, 0, 120, 0, 59, 0, 62, 0, 32, 0, 142, 0, 11, 0, 3, 0, 25, 0, 120, 0, 14,
      0, 62, 0, 22, 0, 3, 0, 32, 0, 96, 0, 120, 0, 21, 0, 134, 0, 3, 0, 82, 0, 120, 0, 59, 0, 136, 0, 26, 0, 3, 0, 38, 0, 120, 0, 14,
      0, 122, 0, 3, 0, 25, 0, 120, 0, 27, 0, 136, 0, 32, 0, 142, 0, 3, 0, 26, 0, 120, 0, 37, 0, 59, 0, 134, 0, 3, 0, 31, 0, 120, 0, 27,
      0, 62, 0, 3, 0, 120, 0, 18, 0, 9, 0, 134, 0, 82, 0, 8, 0, 3, 0, 32, 0, 120, 0, 37, 0, 59, 0, 132, 0, 44, 0, 3, 0, 82, 0, 120, 0,
      59, 0, 132, 0, 25, 0, 3, 0, 31, 0, 120, 0, 14, 0, 122, 0, 44, 0, 3, 0, 57, 0, 120, 0, 27, 0, 62, 0, 25, 0, 3, 0, 68, 0, 120, 0,
      54, 0, 62, 0, 23, 0, 10, 0, 2,
    ];
    expect(sentenceToIds(sentence ?? '', ID_MAP)).toEqual(expected);
  });

  test('bỏ qua ký hiệu lạ, báo lỗi khi bảng thiếu ký hiệu bắt buộc', () => {
    expect(sentenceToIds('a☃', { '^': [1], '_': [0], $: [2], a: [14] })).toEqual([1, 0, 14, 0, 2]);
    expect(() => sentenceToIds('a', { a: [14] })).toThrow('thiếu ký hiệu');
  });
});

test('mọi ký hiệu âm vị của mọi câu lời giảng đều có trong bảng của giọng (không bị bỏ qua khi đọc)', () => {
  const symbols = new Set(SENTENCES.flatMap(([text]) => phonemizeVi(text)).flatMap((s) => Array.from(s)));
  expect([...symbols].filter((s) => !Object.hasOwn(ID_MAP, s))).toEqual([]);
});
