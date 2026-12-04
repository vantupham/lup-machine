/**
 * Vẽ thẻ kết quả 1080×1080 (vuông: hợp Facebook, Instagram, Zalo) trên canvas, ngay trên máy.
 * Cùng phong cách "sổ tay phòng thí nghiệm" với ảnh xem trước của trang; có mã QR về trang chủ và @lupmachine.
 */
import { DISPLAY, drawLines, fitOneLine, font, SANS, wrapToWidth, type Ctx } from '@/features/lecture/render/canvas-text';
import { drawQr, qrDrawSize } from '@/features/lecture/render/qr';
import { absoluteUrl, SITE_URL, SOCIAL_HANDLE } from '@/app/seo/site';
import type { ResultCardText } from './result-card';

export const CARD_SIZE = 1080;
const MONO = "ui-monospace, 'Cascadia Mono', Consolas, monospace";
const COLORS = { paper: '#f7f5ef', surface: '#fffdf8', ink: '#1b2433', muted: '#5b6474', rule: '#d9d4c7', primary: '#1d4ed8', accent: '#0f766e', grid: 'rgba(29, 78, 216, 0.07)', shadow: 'rgba(29, 78, 216, 0.16)' };

function paintBackground(ctx: Ctx): void {
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, CARD_SIZE, CARD_SIZE);
  ctx.fillStyle = COLORS.grid;
  for (let p = 0; p < CARD_SIZE; p += 30) {
    ctx.fillRect(p, 0, 1, CARD_SIZE);
    ctx.fillRect(0, p, CARD_SIZE, 1);
  }
  ctx.fillStyle = COLORS.shadow;
  ctx.fillRect(72, 72, 960, 960);
  ctx.fillStyle = COLORS.surface;
  ctx.fillRect(56, 56, 960, 960);
  ctx.strokeStyle = COLORS.rule;
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 56, 960, 960);
}

/** Logo LUP Machine (cùng hình với favicon), cạnh `size`. */
function paintLogo(ctx: Ctx, x: number, y: number, size: number): void {
  const u = size / 64;
  ctx.fillStyle = COLORS.primary;
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 14 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  for (const [a, b, c, d] of [[20, 22, 44, 44], [44, 22, 20, 44], [20, 22, 44, 22], [20, 44, 44, 44]] as const) {
    ctx.moveTo(x + a * u, y + b * u);
    ctx.lineTo(x + c * u, y + d * u);
  }
  ctx.stroke();
  for (const [cx, cy, fill] of [[20, 22, '#fff'], [44, 22, '#fff'], [20, 44, '#fff'], [44, 44, '#93c5fd']] as const) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x + cx * u, y + cy * u, 6 * u, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function paintResultCard(ctx: Ctx, text: ResultCardText): void {
  const left = 112;
  const width = 848;
  paintBackground(ctx);
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  paintLogo(ctx, left, 112, 64);
  ctx.fillStyle = COLORS.ink;
  ctx.font = font(40, 700, DISPLAY);
  ctx.fillText('LUP Machine', left + 84, 124);

  ctx.fillStyle = COLORS.accent;
  ctx.font = `30px ${MONO}`;
  ctx.fillText(fitOneLine(ctx, text.kicker, width), left, 228);

  // Tiêu đề: tối đa 3 dòng, thu nhỏ chữ nếu cần.
  let size = 60;
  let lines: string[] = [];
  for (; size >= 40; size -= 4) {
    ctx.font = font(size, 700, DISPLAY);
    lines = wrapToWidth(ctx, text.headline, width);
    if (lines.length <= 3) break;
  }
  ctx.fillStyle = COLORS.ink;
  const afterHeadline = drawLines(ctx, lines.slice(0, 3), left, 280, size * 1.2);

  ctx.fillStyle = COLORS.primary;
  ctx.font = font(180, 700, SANS);
  const scoreTop = Math.max(afterHeadline + 24, 470);
  ctx.fillText(text.score, left - 6, scoreTop);
  ctx.fillStyle = COLORS.ink;
  ctx.font = font(32, 600, SANS);
  const afterLabel = drawLines(ctx, wrapToWidth(ctx, text.scoreLabel, width).slice(0, 2), left, scoreTop + 196, 42);
  ctx.fillStyle = COLORS.muted;
  ctx.font = `26px ${MONO}`;
  ctx.fillText(fitOneLine(ctx, text.counts, width), left, afterLabel + 14);

  // Chân thẻ: lời mời + link + @lupmachine bên trái, mã QR bên phải.
  const footTop = 808;
  ctx.fillStyle = COLORS.rule;
  ctx.fillRect(left, footTop, width, 2);
  const qrMax = 168;
  const qrSide = qrDrawSize(absoluteUrl('/'), qrMax);
  drawQr(ctx, absoluteUrl('/'), left + width - qrSide, footTop + 20, qrMax, { dark: COLORS.ink, light: '#ffffff' });
  const textWidth = width - qrSide - 32;
  ctx.fillStyle = COLORS.ink;
  ctx.font = font(32, 700, SANS);
  ctx.fillText(fitOneLine(ctx, text.tryIt, textWidth), left, footTop + 36);
  ctx.fillStyle = COLORS.primary;
  ctx.font = `24px ${MONO}`;
  ctx.fillText(fitOneLine(ctx, SITE_URL.replace(/^https:\/\//, ''), textWidth), left, footTop + 88);
  ctx.font = font(30, 700, SANS);
  ctx.fillText(SOCIAL_HANDLE, left, footTop + 128);
}

export async function renderResultCard(text: ResultCardText): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_SIZE;
  canvas.height = CARD_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ canvas 2D');
  await document.fonts?.ready;
  paintResultCard(ctx, text);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Không tạo được ảnh thẻ'))), 'image/png');
  });
}
