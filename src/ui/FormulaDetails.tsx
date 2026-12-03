import { useId, useState, type ReactNode } from 'react';
import { Calculator, ChevronDown, ChevronUp } from '@/ui/icons';
import { useModeStore } from '@/ui/mode-store';

interface FormulaDetailsProps {
  /** Dòng trên nút mở, ví dụ "Xem phép tính: một bước học". */
  readonly summary: string;
  readonly children: ReactNode;
}

/**
 * Phần phép tính chi tiết. Khám phá: thu gọn sau nút "Xem phép tính", chỉ dựng nội dung khi mở
 * (phần này thường tính nặng). Chuyên sâu: hiện thẳng. Cấu trúc giống nhau ở hai chế độ nên đổi
 * chế độ không dựng lại nội dung (giữ nguyên lựa chọn đang xem bên trong).
 */
export function FormulaDetails({ summary, children }: FormulaDetailsProps) {
  const id = useId();
  const isExplore = useModeStore((s) => s.mode === 'explore');
  const [isOpen, setIsOpen] = useState(false);
  const showContent = !isExplore || isOpen;
  return (
    <div className={isExplore ? 'rounded border border-dashed border-rule p-3' : undefined} data-testid={isExplore ? 'formula-details' : undefined}>
      {isExplore && (
        <button type="button" aria-expanded={isOpen} aria-controls={isOpen ? id : undefined} onClick={() => setIsOpen(!isOpen)} className="flex items-center gap-2 text-left text-sm font-medium text-muted hover:text-ink">
          <Calculator />
          {summary}
          {isOpen ? <ChevronUp /> : <ChevronDown />}
        </button>
      )}
      {showContent && (
        <div id={id} className={isExplore ? 'mt-3 space-y-3' : 'space-y-3'}>
          {children}
        </div>
      )}
    </div>
  );
}
