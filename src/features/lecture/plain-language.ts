/**
 * Lời giảng mức Khám phá: học sinh chưa có nhiều kiến thức nền, nên mỗi câu được viết lại theo lối kể chuyện,
 * ví dụ gần gũi đi trước, thuật ngữ đi sau (hoặc bỏ hẳn). Câu dễ hiểu nằm ở `lecture.imagePlain.*`,
 * cùng tên khóa và cùng biến với `lecture.image.*`; câu nào chưa viết lại thì dùng câu gốc.
 */
import type { TFunction } from 'i18next';

const BASE = 'lecture.image.';
export const PLAIN = 'lecture.imagePlain.';

/** Không thể trùng một câu thật: dùng để biết khóa dễ hiểu có tồn tại hay không. */
const MISSING = '\u0000missing';

/**
 * Hàm dịch ưu tiên câu dễ hiểu (nếu có) cho mọi khóa `lecture.image.*`; khóa khác giữ nguyên.
 * Không dùng ngôn ngữ dự phòng khi dò: thiếu câu dễ hiểu tiếng Việt thì dùng câu gốc tiếng Việt,
 * không lấy nhầm câu dễ hiểu tiếng Anh.
 */
export function plainFirst(t: TFunction): TFunction {
  const wrapped = (key: unknown, options?: unknown): unknown => {
    const opts = (typeof options === 'object' && options !== null ? options : {}) as Record<string, unknown>;
    if (typeof key === 'string' && key.startsWith(BASE)) {
      const plain = (t as unknown as (k: string, o: Record<string, unknown>) => string)(`${PLAIN}${key.slice(BASE.length)}`, { ...opts, defaultValue: MISSING, fallbackLng: false });
      if (plain !== MISSING) return plain;
    }
    return (t as unknown as (k: unknown, o?: unknown) => unknown)(key, options);
  };
  return wrapped as unknown as TFunction;
}
