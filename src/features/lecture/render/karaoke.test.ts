import { KARAOKE_SAFE_ZONE, karaokeAt } from './karaoke';

const cue = { start: 10, end: 14, text: 'Máy hơi học vẹt rồi' };

describe('karaokeAt', () => {
  test('từ sáng lên lần lượt theo thời gian của đoạn phụ đề', () => {
    expect(karaokeAt(cue, 10).active).toBe(0);
    const order = [10, 11, 12, 13, 13.99].map((t) => karaokeAt(cue, t).active);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(karaokeAt(cue, 13.99).active).toBe(4);
    expect(karaokeAt(cue, 99).active).toBe(4);
    expect(karaokeAt(cue, 0).active).toBe(0);
  });

  test('từ dài chiếm nhiều thời gian hơn từ ngắn', () => {
    const long = { start: 0, end: 10, text: 'a supercalifragilistic b' };
    // Nửa đầu đoạn vẫn còn ở từ dài.
    expect(karaokeAt(long, 5).active).toBe(1);
  });

  test('dấu câu không tính vào độ dài; phụ đề hai dòng vẫn tách đúng từ', () => {
    expect(karaokeAt({ start: 0, end: 1, text: 'Đúng rồi,\nđúng.' }, 0.99).words).toEqual(['Đúng', 'rồi,', 'đúng.']);
    expect(karaokeAt({ start: 0, end: 1, text: '   ' }, 0.5)).toEqual({ words: [], active: -1 });
  });

  test('vùng an toàn tránh nút bên phải và 20% dưới cùng của ứng dụng điện thoại', () => {
    expect(KARAOKE_SAFE_ZONE.centerX + KARAOKE_SAFE_ZONE.maxWidth / 2).toBeLessThanOrEqual(0.86);
    expect(KARAOKE_SAFE_ZONE.bottom).toBeLessThanOrEqual(0.8);
  });
});
