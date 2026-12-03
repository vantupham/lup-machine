import { buildTermMatcher, splitTerms } from './find-terms';

const matcher = buildTermMatcher([
  { id: 'epoch', match: 'lượt học|epoch' },
  { id: 'batch', match: 'cỡ lô|batch size|batch' },
  { id: 'r2', match: 'R²' },
  { id: 'feature', match: 'đặc trưng' },
]);

describe('tách thuật ngữ trong một đoạn chữ', () => {
  test('gạch chân lần đầu của mỗi thuật ngữ, giữ nguyên chữ hoa thường như trong câu', () => {
    expect(splitTerms('Sau mỗi Lượt học, máy sửa. Lượt học sau tốt hơn.', matcher)).toEqual([
      { kind: 'text', text: 'Sau mỗi ' },
      { kind: 'term', text: 'Lượt học', id: 'epoch' },
      { kind: 'text', text: ', máy sửa. Lượt học sau tốt hơn.' },
    ]);
  });

  test('cách viết dài thắng cách viết ngắn ("batch size" chứ không phải "batch")', () => {
    expect(splitTerms('Batch size là 8', matcher)).toEqual([
      { kind: 'term', text: 'Batch size', id: 'batch' },
      { kind: 'text', text: ' là 8' },
    ]);
  });

  test('không bắt nửa chữ, kể cả chữ có dấu tiếng Việt', () => {
    expect(splitTerms('epochs và đặc trưngx', matcher)).toEqual([{ kind: 'text', text: 'epochs và đặc trưngx' }]);
  });

  test('ký hiệu như R² vẫn nhận ra', () => {
    expect(splitTerms('R² trên tập Kiểm tra', matcher)[0]).toEqual({ kind: 'term', text: 'R²', id: 'r2' });
  });

  test('bỏ qua thuật ngữ đã gạch ở chỗ khác', () => {
    expect(splitTerms('một epoch', matcher, new Set(['epoch']))).toEqual([{ kind: 'text', text: 'một epoch' }]);
  });

  test('không có bảng thuật ngữ thì trả nguyên đoạn', () => {
    expect(splitTerms('epoch', buildTermMatcher([]))).toEqual([{ kind: 'text', text: 'epoch' }]);
  });
});
