import { act, render, screen } from '@testing-library/react';
import { BusyToast, DONE_VISIBLE_MS } from './BusyToast';

describe('BusyToast', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test('hiện việc đang chạy nền, xong thì báo kết quả thoáng qua rồi ẩn', () => {
    vi.useFakeTimers();
    const { rerender } = render(<BusyToast busyText="Đang lưu 3 ảnh…" doneText={null} />);
    expect(screen.getByRole('status')).toHaveTextContent('Đang lưu 3 ảnh…');

    rerender(<BusyToast busyText={null} doneText="Đã thêm 3 ảnh." />);
    act(() => vi.advanceTimersByTime(0));
    expect(screen.getByRole('status')).toHaveTextContent('Đã thêm 3 ảnh.');

    act(() => vi.advanceTimersByTime(DONE_VISIBLE_MS));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  test('không hiện gì khi chưa từng chạy nền, dù đã có thông báo khác', () => {
    render(<BusyToast busyText={null} doneText="Đã đổi tên lớp." />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  test('việc mới bắt đầu thì bỏ kết quả cũ; việc đó xong mà không có kết quả thì không hiện lại kết quả cũ', () => {
    vi.useFakeTimers();
    const { rerender } = render(<BusyToast busyText="Việc 1" doneText={null} />);
    rerender(<BusyToast busyText={null} doneText="Kết quả 1" />);
    act(() => vi.advanceTimersByTime(0));
    rerender(<BusyToast busyText="Việc 2" doneText="Kết quả 1" />);
    expect(screen.getByRole('status')).toHaveTextContent('Việc 2');

    rerender(<BusyToast busyText={null} doneText={null} />);
    act(() => vi.advanceTimersByTime(DONE_VISIBLE_MS));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  test('thông báo đổi trong lúc đang hiện kết quả vẫn tự ẩn đúng hẹn', () => {
    vi.useFakeTimers();
    const { rerender } = render(<BusyToast busyText="Đang xử lý…" doneText={null} />);
    rerender(<BusyToast busyText={null} doneText="Đã thêm 1 ảnh." />);
    rerender(<BusyToast busyText={null} doneText="Thông báo khác" />);

    act(() => vi.advanceTimersByTime(DONE_VISIBLE_MS));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
