/**
 * Ghép danh sách vừa đọc lại từ cơ sở dữ liệu với danh sách cũ: bản ghi nào không đổi thì DÙNG LẠI đúng đối tượng cũ.
 * Nhờ vậy thêm 1 ảnh không làm cả trăm ảnh cũ "mới tinh" (tạo lại URL, giải mã lại, tính lại mọi thứ).
 * Nếu không có gì đổi (cùng thứ tự, cùng bản ghi) thì trả về chính mảng cũ.
 */
export function reuseUnchanged<T extends { readonly id: string }>(
  previous: readonly T[],
  next: readonly T[],
  isSame: (a: T, b: T) => boolean,
): T[] {
  const byId = new Map(previous.map((record) => [record.id, record]));
  const merged = next.map((record) => {
    const old = byId.get(record.id);
    return old && isSame(old, record) ? old : record;
  });
  const isUnchanged = merged.length === previous.length && merged.every((record, i) => record === previous[i]);
  return isUnchanged ? (previous as T[]) : merged;
}
