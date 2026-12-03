import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { LoaderCircle } from '@/ui/icons';

/** Giai đoạn của việc thêm ảnh đang chạy nền: tải bộ làm mờ (lần đầu) → xử lý từng ảnh → lưu và hiện ảnh. */
export type PendingPhase = 'loading-model' | 'processing' | 'saving';

/** Việc thêm ảnh vào một lớp đang chạy nền. Chỉ một việc tại một thời điểm (các nút thêm ảnh bị khóa). */
export interface PendingSamples {
  readonly classId: string;
  readonly className: string;
  readonly phase: PendingPhase;
  readonly done: number;
  readonly total: number;
}

/** Số ô chờ tối đa hiện trong lưới ảnh: đủ để thấy "ảnh đang tới" mà không đẩy trang dài ra. */
const MAX_PLACEHOLDERS = 8;

export function pendingText(t: TFunction, pending: PendingSamples): string {
  switch (pending.phase) {
    case 'loading-model':
      return t('project.pending.loadingModel');
    case 'processing':
      return t('project.upload.processing', { done: pending.done, total: pending.total });
    case 'saving':
      return t('project.pending.saving', { count: pending.total });
  }
}

/** Số ảnh chưa hiện ra (để vẽ ô chờ). */
export function pendingCount(pending: PendingSamples): number {
  return Math.min(MAX_PLACEHOLDERS, Math.max(0, pending.phase === 'saving' ? pending.total : pending.total - pending.done));
}

/**
 * Dòng "đang chạy nền" ngay trong thẻ lớp: người dùng thấy ở đúng chỗ vừa bấm.
 * Không phải vùng đọc tự động (thông báo nổi ở góc màn hình đã đọc), tránh trình đọc màn hình đọc hai lần.
 */
export function PendingLine({ pending }: { readonly pending: PendingSamples }) {
  const { t } = useTranslation();
  return (
    <p className="flex items-center gap-2 text-sm text-primary" data-testid={`pending-${pending.classId}`}>
      <LoaderCircle className="animate-spin" />
      <span>{pendingText(t, pending)}</span>
    </p>
  );
}

/** Ô ảnh mờ nhấp nháy, giữ chỗ cho ảnh sắp được thêm. */
export function PendingTiles({ count, className }: { readonly count: number; readonly className: string }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <li key={`pending-${i}`} aria-hidden="true" data-testid="pending-tile" className={`animate-pulse rounded-sm border border-dashed border-primary/40 bg-primary/10 ${className}`} />
      ))}
    </>
  );
}
