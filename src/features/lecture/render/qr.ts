/**
 * Mã QR trên khung video (cảnh cuối): người xem trên TikTok/Facebook quét để mở LUP Machine,
 * vì đường link github.io dài, khó gõ lại. Mã hóa bằng uqr (MIT, không phụ thuộc gì).
 */
import { encode } from 'uqr';

/** Viền trắng bắt buộc quanh mã (4 ô theo chuẩn QR) để điện thoại nhận ra mã. */
export const QR_QUIET_ZONE = 4;

const cache = new Map<string, readonly (readonly boolean[])[]>();

/** Ma trận ô đen/trắng (không viền), mức sửa lỗi M (~15%) chịu được nén video. Lưu lại theo nội dung. */
export function qrModules(text: string): readonly (readonly boolean[])[] {
  const hit = cache.get(text);
  if (hit) return hit;
  const modules = encode(text, { ecc: 'M', border: 0 }).data;
  cache.set(text, modules);
  return modules;
}

/** Cạnh một ô (điểm ảnh nguyên) để cả mã kèm viền vừa trong `maxSize`. */
function qrCell(text: string, maxSize: number): number {
  return Math.max(1, Math.floor(maxSize / (qrModules(text).length + QR_QUIET_ZONE * 2)));
}

/** Cạnh thật của mã khi vẽ trong `maxSize` (nhỏ hơn hoặc bằng `maxSize`): dùng để căn giữa. */
export function qrDrawSize(text: string, maxSize: number): number {
  return qrCell(text, maxSize) * (qrModules(text).length + QR_QUIET_ZONE * 2);
}

export interface QrColors {
  readonly dark: string;
  readonly light: string;
}

/**
 * Vẽ mã QR vào ô vuông tối đa `maxSize` tại (x, y). Mỗi ô là số điểm ảnh nguyên (nét, không nhòe).
 * Trả về cạnh thật đã vẽ (gồm viền trắng).
 */
export function drawQr(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxSize: number, colors: QrColors): number {
  const modules = qrModules(text);
  const cell = qrCell(text, maxSize);
  const size = qrDrawSize(text, maxSize);
  const left = Math.round(x);
  const top = Math.round(y);
  ctx.fillStyle = colors.light;
  ctx.fillRect(left, top, size, size);
  ctx.fillStyle = colors.dark;
  modules.forEach((row, r) =>
    row.forEach((on, c) => {
      if (on) ctx.fillRect(left + (c + QR_QUIET_ZONE) * cell, top + (r + QR_QUIET_ZONE) * cell, cell, cell);
    }),
  );
  return size;
}
