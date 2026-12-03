import { useEffect, useRef, useState } from 'react';
import { Check, LoaderCircle, TriangleAlert } from '@/ui/icons';

/** Thông báo "xong" còn hiện bao lâu sau khi việc chạy nền kết thúc. */
export const DONE_VISIBLE_MS = 4000;

interface BusyToastProps {
  /** Đang chạy nền: mô tả việc đang làm. null: không có việc gì. */
  readonly busyText: string | null;
  /** Kết quả của việc vừa xong (hiện thoáng qua khi `busyText` vừa thành null). */
  readonly doneText: string | null;
  readonly isError?: boolean;
}

/**
 * Thông báo nổi ở góc dưới màn hình: luôn thấy dù đang cuộn ở đâu, để người dùng biết máy đang làm và chờ.
 * Là vùng đọc tự động duy nhất cho việc chạy nền (trình đọc màn hình đọc một lần).
 */
export function BusyToast({ busyText, doneText, isError = false }: BusyToastProps) {
  const [flash, setFlash] = useState<string | null>(null);
  const wasBusy = useRef(false);
  /** Đọc kết quả mới nhất lúc vừa xong, không chạy lại hiệu ứng (và hủy hẹn giờ) mỗi khi thông báo đổi. */
  const latestDone = useRef(doneText);
  useEffect(() => {
    latestDone.current = doneText;
  }, [doneText]);

  useEffect(() => {
    if (busyText !== null) {
      wasBusy.current = true;
      return;
    }
    if (!wasBusy.current) return;
    wasBusy.current = false;
    if (!latestDone.current) return;
    const done = latestDone.current;
    const show = window.setTimeout(() => setFlash(done), 0);
    const hide = window.setTimeout(() => setFlash(null), DONE_VISIBLE_MS);
    // Việc mới bắt đầu (hoặc rời trang) thì bỏ kết quả cũ.
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
      setFlash(null);
    };
  }, [busyText]);

  const text = busyText ?? flash;
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-center sm:inset-x-auto sm:right-6 sm:bottom-6">
      {text && (
        // Kết quả đã có thông báo riêng trên trang đọc rồi: phần "xong" chỉ để nhìn, không đọc lại lần nữa.
        <p
          aria-hidden={busyText ? undefined : true}
          className={`pointer-events-auto flex max-w-sm items-center gap-2 rounded-lg border bg-paper px-4 py-3 text-sm shadow-lg ${
            busyText ? 'border-primary' : isError ? 'border-danger text-danger' : 'border-rule'
          }`}
        >
          {busyText ? (
            <LoaderCircle className="shrink-0 animate-spin text-primary" />
          ) : isError ? (
            <TriangleAlert className="shrink-0" />
          ) : (
            <Check className="shrink-0 text-primary" />
          )}
          <span>{text}</span>
        </p>
      )}
    </div>
  );
}
