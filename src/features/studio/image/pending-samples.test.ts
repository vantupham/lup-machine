import i18n from '@/i18n';
import { pendingCount, pendingText, type PendingSamples } from './pending-samples';

const base: PendingSamples = { classId: 'c', className: 'Nhựa', phase: 'processing', done: 2, total: 5 };

describe('pending-samples', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('vi');
  });

  test('mô tả từng giai đoạn', () => {
    expect(pendingText(i18n.t, { ...base, phase: 'loading-model' })).toMatch(/tải bộ làm mờ khuôn mặt/);
    expect(pendingText(i18n.t, base)).toBe('Đang xử lý 2/5 ảnh…');
    expect(pendingText(i18n.t, { ...base, phase: 'saving', total: 4 })).toMatch(/Đang lưu 4 ảnh/);
  });

  test('số ô chờ: ảnh chưa xử lý xong, lúc lưu là cả lô, tối đa 8', () => {
    expect(pendingCount(base)).toBe(3);
    expect(pendingCount({ ...base, phase: 'saving', total: 4 })).toBe(4);
    expect(pendingCount({ ...base, done: 0, total: 50 })).toBe(8);
  });
});
