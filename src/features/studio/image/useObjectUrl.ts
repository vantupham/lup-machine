import { useEffect, useMemo } from 'react';
import type { StoredImage } from '@/storage/db';

/** Tạo URL tạm cho ảnh đã lưu và thu hồi khi không dùng nữa (tránh rò rỉ bộ nhớ). */
export function useObjectUrl(image: StoredImage): string {
  // Theo bytes chứ không theo đối tượng ảnh: đọc lại cùng ảnh từ cơ sở dữ liệu không tạo URL (và giải mã) lại.
  const { bytes, mime } = image;
  const url = useMemo(() => URL.createObjectURL(new Blob([bytes], { type: mime })), [bytes, mime]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return url;
}
