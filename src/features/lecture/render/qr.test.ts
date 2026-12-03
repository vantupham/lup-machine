import { drawQr, QR_QUIET_ZONE, qrDrawSize, qrModules } from './qr';
import { OUTRO_QR_URL } from './paint-basic';

/** Bút vẽ giả: ghi lại các ô đã tô theo màu. */
function fakeCtx() {
  const rects: Array<{ x: number; y: number; w: number; h: number; color: string }> = [];
  const ctx = {
    fillStyle: '',
    fillRect(x: number, y: number, w: number, h: number) {
      rects.push({ x, y, w, h, color: String(this.fillStyle) });
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, rects };
}

describe('mã QR trên video', () => {
  test('cảnh cuối dẫn về trang chủ LUP Machine', () => {
    expect(OUTRO_QR_URL).toBe('https://vantupham.github.io/lupmachine/');
  });

  test('ma trận vuông, đúng cỡ của một phiên bản QR (21 + 4k ô), có 3 ô định vị ở góc', () => {
    const m = qrModules(OUTRO_QR_URL);
    expect(m.length).toBe(m[0]!.length);
    expect((m.length - 21) % 4).toBe(0);
    // Ô định vị 7×7: viền đen ở 3 góc trên trái, trên phải, dưới trái.
    for (const [r, c] of [[0, 0], [0, m.length - 7], [m.length - 7, 0]] as const) {
      expect(m[r]![c]).toBe(true);
      expect(m[r + 6]![c + 6]).toBe(true);
      expect(m[r + 1]![c + 1]).toBe(false);
      expect(m[r + 3]![c + 3]).toBe(true);
    }
  });

  test('vẽ: nền trắng có viền 4 ô, mỗi ô là số điểm ảnh nguyên, cỡ thật không vượt khung', () => {
    const { ctx, rects } = fakeCtx();
    const size = drawQr(ctx, OUTRO_QR_URL, 10.4, 20.6, 250, { dark: '#000', light: '#fff' });
    const m = qrModules(OUTRO_QR_URL);
    const cell = size / (m.length + QR_QUIET_ZONE * 2);
    expect(Number.isInteger(cell)).toBe(true);
    expect(size).toBeLessThanOrEqual(250);
    expect(size).toBe(qrDrawSize(OUTRO_QR_URL, 250));
    expect(rects[0]).toEqual({ x: 10, y: 21, w: size, h: size, color: '#fff' });
    const dark = rects.slice(1);
    expect(dark).toHaveLength(m.flat().filter(Boolean).length);
    expect(Math.min(...dark.map((r) => r.x))).toBe(10 + QR_QUIET_ZONE * cell);
  });
});
