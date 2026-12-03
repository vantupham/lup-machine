/**
 * Trả về hàm gọi trong vòng lặp việc nặng: chỉ nhường cho trình duyệt vẽ khi đã quá `everyMs` từ lần trước
 * (lần đầu luôn nhường), để tiến độ cập nhật đều mà không làm chậm cả lô.
 */
export function createPaintThrottle(everyMs: number): () => Promise<void> {
  let last = -Infinity;
  return async () => {
    if (performance.now() - last <= everyMs) return;
    await nextPaint();
    last = performance.now();
  };
}

/** Số mili giây tối đa chờ khung hình (tab ẩn thì requestAnimationFrame không chạy). */
const PAINT_TIMEOUT_MS = 50;

/**
 * Chờ trình duyệt vẽ xong khung hình hiện tại rồi mới chạy tiếp: thông báo "đang xử lý" kịp hiện
 * trước khi việc nặng (giải mã, làm mờ khuôn mặt) chiếm luồng chính.
 */
export function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      window.clearTimeout(fallback);
      resolve();
    };
    const fallback = window.setTimeout(done, PAINT_TIMEOUT_MS);
    if (typeof requestAnimationFrame !== 'function') return;
    // rAF chạy ngay TRƯỚC lần vẽ; setTimeout 0 bên trong chạy SAU khi vẽ xong.
    requestAnimationFrame(() => window.setTimeout(done, 0));
  });
}
