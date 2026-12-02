import i18n from '@/i18n';
import en from '@/i18n/en.json';
import vi from '@/i18n/vi.json';
import { plainFirst } from './plain-language';

type Tree = { readonly [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out.set(path, value);
    else flatten(value, path).forEach((v, k) => out.set(k, v));
  }
  return out;
}

const vars = (text: string): Set<string> => new Set(Array.from(text.matchAll(/\{\{(\w+)\}\}/g), ([, name]) => name!));

describe('plainFirst', () => {
  const t = plainFirst(i18n.getFixedT('vi'));

  test('có câu dễ hiểu thì dùng, kèm điền biến', () => {
    expect(t('lecture.image.data.perClass', { name: 'Lá khỏe', train: 24, test: 6 })).toBe('Lá khỏe: 24 ảnh để học, 6 ảnh để kiểm tra.');
    expect(t('lecture.image.titles.training')).toBe('Máy học bài');
  });

  test('chưa có câu dễ hiểu thì dùng câu gốc; khóa ngoài lời giảng giữ nguyên', () => {
    expect(t('lecture.image.network.softmax')).toBe(i18n.getFixedT('vi')('lecture.image.network.softmax'));
    expect(t('lecture.unknown')).toBe(i18n.getFixedT('vi')('lecture.unknown'));
  });
});

describe.each([
  ['vi', vi.lecture as unknown as Tree],
  ['en', en.lecture as unknown as Tree],
])('lecture.imagePlain (%s)', (_lang, lecture) => {
  const base = flatten(lecture.image as Tree);
  const plain = flatten(lecture.imagePlain as Tree);

  test('mỗi câu dễ hiểu thay đúng một câu gốc, không dùng biến lạ (chỉ thêm "tenths" cho "khoảng n trên 10")', () => {
    const problems = [...plain].flatMap(([key, text]) => {
      const original = base.get(key);
      if (original === undefined) return [`${key}: không có câu gốc`];
      const extra = [...vars(text)].filter((v) => !vars(original).has(v) && v !== 'tenths');
      return extra.length > 0 ? [`${key}: biến lạ ${extra.join(', ')}`] : [];
    });
    expect(problems).toEqual([]);
  });

  test('có câu dễ hiểu cho mọi tiêu đề cảnh Khám phá và mọi câu thường gặp', () => {
    for (const key of ['titles.data', 'titles.training', 'data.total', 'training.accuracy', 'evaluation.result', 'cam.lead', 'oddImage.why', 'summary.question']) {
      expect(plain.has(key)).toBe(true);
    }
  });
});
