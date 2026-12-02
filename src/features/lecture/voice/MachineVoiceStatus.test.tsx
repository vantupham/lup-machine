import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@/i18n';
import { MachineVoiceStatus } from './MachineVoiceStatus';
import type { MachineStatus } from './useMachineVoices';

const show = (status: MachineStatus, onRetry = vi.fn()) => {
  const view = render(<MachineVoiceStatus status={status} onRetry={onRetry} />);
  return { ...view, onRetry };
};

describe('MachineVoiceStatus', () => {
  test('đang tải: phần trăm và thanh tiến độ (không vượt 100%)', () => {
    show({ phase: 'downloading', loaded: 5, total: 10 });
    expect(screen.getByText('Đang tải giọng máy: 50%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('value', '50');
  });

  test('không biết tổng dung lượng: thanh tiến độ chạy không xác định', () => {
    show({ phase: 'downloading', loaded: 5, total: null });
    expect(screen.getByText('Đang tải giọng máy: …%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).not.toHaveAttribute('value');
  });

  test('khởi động và đọc từng cảnh (đếm từ 1)', () => {
    const { rerender } = show({ phase: 'starting' });
    expect(screen.getByText('Đang khởi động giọng máy…')).toBeInTheDocument();
    rerender(<MachineVoiceStatus status={{ phase: 'generating', done: 0, total: 12 }} onRetry={vi.fn()} />);
    expect(screen.getByText('Giọng máy đang đọc cảnh 1/12…')).toBeInTheDocument();
  });

  test('lỗi: báo lý do, bấm Thử lại', async () => {
    const { onRetry } = show({ phase: 'error', message: 'mất mạng' });
    expect(screen.getByText(/Không dùng được giọng máy: mất mạng/)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(onRetry).toHaveBeenCalled();
  });

  test('chưa dùng hoặc đã xong: không hiện gì', () => {
    const { container, rerender } = show({ phase: 'idle' });
    expect(container).toBeEmptyDOMElement();
    rerender(<MachineVoiceStatus status={{ phase: 'ready' }} onRetry={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});
