import { createTranslator } from './translate';
import { absoluteUrl } from './site';

describe('hàm dịch lúc build', () => {
  const t = createTranslator({ a: { b: 'Xin chào {{name}}, {{ n }} lần', plain: 'Không đổi {{x}}' }, list: ['x'] });

  test('tra khóa lồng nhau và thay biến', () => {
    expect(t('a.b', { name: 'An', n: 3 })).toBe('Xin chào An, 3 lần');
  });

  test('biến không truyền thì giữ nguyên', () => {
    expect(t('a.plain')).toBe('Không đổi {{x}}');
  });

  test('khóa thiếu hoặc không phải chuỗi thì báo lỗi rõ', () => {
    expect(() => t('a.c')).toThrow('Thiếu chuỗi dịch "a.c"');
    expect(() => t('a')).toThrow(/a/);
    expect(() => t('list')).toThrow(/list/);
  });
});

describe('địa chỉ đầy đủ', () => {
  test('có dấu / cuối, không lặp', () => {
    expect(absoluteUrl('/')).toBe('https://vantupham.github.io/lupmachine/');
    expect(absoluteUrl('/bai-hoc')).toBe('https://vantupham.github.io/lupmachine/bai-hoc/');
    expect(absoluteUrl('/bai-hoc/')).toBe('https://vantupham.github.io/lupmachine/bai-hoc/');
  });
});
