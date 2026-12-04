import { Suspense, useCallback, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Film } from '@/ui/icons';

interface LectureButtonProps {
  /** Đã huấn luyện ít nhất một lần: mới có gì để kể trong video. */
  readonly hasRun: boolean;
  /** Hộp thoại video (thường nạp lười); `onClose` giữ nguyên giữa các lần vẽ. */
  readonly renderPanel: (onClose: () => void) => ReactNode;
}

/** Nút mở "Video bài giảng" ở đầu trang dự án: chỉ bật khi đã huấn luyện ít nhất một lần. */
export function LectureButton({ hasRun, renderPanel }: LectureButtonProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  // Giữ nguyên hàm: Dialog chạy lại effect (trả focus) mỗi khi onClose đổi.
  const close = useCallback(() => setIsOpen(false), []);
  return (
    <>
      <button
        type="button"
        className="btn btn-ghost"
        disabled={!hasRun}
        title={hasRun ? undefined : t('lecture.panel.openHint')}
        aria-describedby={hasRun ? undefined : 'lecture-open-hint'}
        onClick={() => setIsOpen(true)}
      >
        <Film /> {t('lecture.panel.open')}
      </button>
      {!hasRun && (
        <span id="lecture-open-hint" className="sr-only">
          {t('lecture.panel.openHint')}
        </span>
      )}
      {isOpen && <Suspense fallback={null}>{renderPanel(close)}</Suspense>}
    </>
  );
}
