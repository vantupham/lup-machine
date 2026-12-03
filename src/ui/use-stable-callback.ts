import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * Hàm có danh tính cố định qua mọi lần vẽ nhưng luôn gọi phiên bản mới nhất của `fn`.
 * Dùng cho thao tác truyền xuống các ô ảnh đã `memo`, để vẽ lại trang không kéo theo vẽ lại cả lưới ảnh.
 */
export function useStableCallback<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const latest = useRef(fn);
  useLayoutEffect(() => {
    latest.current = fn;
  });
  return useCallback((...args: A) => latest.current(...args), []);
}
