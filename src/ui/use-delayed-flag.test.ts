import { act, renderHook } from '@testing-library/react';
import { useDelayedFlag } from './use-delayed-flag';

describe('useDelayedFlag', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test('chỉ bật khi cờ giữ đủ lâu, tắt ngay khi cờ tắt', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ flag }) => useDelayedFlag(flag, 300), { initialProps: { flag: true } });
    expect(result.current).toBe(false);

    act(() => vi.advanceTimersByTime(300));
    expect(result.current).toBe(true);

    rerender({ flag: false });
    expect(result.current).toBe(false);
  });

  test('việc xong nhanh hơn độ trễ thì không bao giờ bật', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ flag }) => useDelayedFlag(flag, 300), { initialProps: { flag: true } });
    act(() => vi.advanceTimersByTime(100));
    rerender({ flag: false });
    act(() => vi.advanceTimersByTime(500));
    expect(result.current).toBe(false);
  });
});
