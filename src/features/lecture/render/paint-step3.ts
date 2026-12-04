/** Hình cho các cảnh Bước 3 "Biểu diễn": vector đặc trưng thật và bản đồ 2D của mọi ảnh. */
import { ease, fitOneLine, font, type Ctx } from './canvas-text';
import { classColor, VIDEO_COLORS as C } from './palette';
import { formatNumber, imageSource, type PaintEnv, type Painter } from './paint-env';
import type { Rect } from './frame-layout';

const K = 'lecture.canvas';

/**
 * Thang màu cho giá trị đặc trưng: tối (số nhỏ) → vàng sáng (số lớn). Căn bậc hai làm sáng phần số nhỏ
 * (đa số đặc trưng gần 0 sau ReLU) mà vẫn giữ đúng thứ tự: ô sáng hơn luôn là số lớn hơn.
 */
export function heat(t: number): string {
  const x = Math.sqrt(Math.min(1, Math.max(0, t)));
  const lerp = (a: number, b: number) => Math.round(a + (b - a) * x);
  return `rgb(${lerp(27, 253)}, ${lerp(36, 230)}, ${lerp(51, 138)})`;
}

/** Vẽ một vector thành lưới ô màu (đủ mọi giá trị, theo hàng). */
function drawStrip(ctx: Ctx, values: readonly number[], box: Rect, columns: number, max: number, reveal: number): void {
  const rows = Math.ceil(values.length / columns);
  const cw = box.w / columns;
  const ch = box.h / rows;
  const shown = Math.round(values.length * reveal);
  for (let i = 0; i < shown; i++) {
    ctx.fillStyle = heat(max > 0 ? (values[i] ?? 0) / max : 0);
    ctx.fillRect(box.x + (i % columns) * cw, box.y + Math.floor(i / columns) * ch, Math.ceil(cw), Math.ceil(ch));
  }
}

/** Vector đặc trưng: ba hàng (ảnh, tên lớp, lưới 1280 ô màu), độ giống cosine với ảnh 1 bên phải. */
export const paintFeatures: Painter<'features'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const isRow = rect.w > rect.h;
  const captionH = fonts.small * 2;
  const rowH = (rect.h - captionH) / Math.max(1, visual.items.length);
  const thumb = Math.min(rowH * 0.85, rect.w * 0.16);
  const scoreW = isRow ? fonts.body * 7 : 0;
  const stripX = rect.x + thumb + fonts.small;
  const stripW = rect.w - thumb - fonts.small - scoreW;
  const columns = isRow ? 64 : 40;
  // Thang theo mức 95% giá trị (vài số rất lớn không làm tối cả lưới); số lớn hơn mức này đều sáng nhất.
  const sorted = visual.items.flatMap((item) => item.values).sort((a, b) => a - b);
  const max = Math.max(1e-9, sorted[Math.floor(sorted.length * 0.95)] ?? 0);
  const scores = [null, visual.sameClass, visual.otherClass];
  visual.items.forEach((item, i) => {
    const y = rect.y + i * rowH;
    ctx.globalAlpha = ease(progress, i * 0.08, 0.1 + i * 0.08);
    const img = imageSource(env, item.imageId);
    if (img) ctx.drawImage(img, rect.x, y + (rowH - thumb) / 2, thumb, thumb);
    ctx.strokeStyle = classColor(item.classIndex);
    ctx.lineWidth = 4;
    ctx.strokeRect(rect.x, y + (rowH - thumb) / 2, thumb, thumb);
    const stripH = Math.min(rowH * 0.8, thumb);
    ctx.globalAlpha = 1;
    drawStrip(ctx, item.values, { x: stripX, y: y + (rowH - stripH) / 2, w: stripW, h: stripH }, columns, max, ease(progress, 0.05 + i * 0.08, 0.3 + i * 0.08));
    const score = scores[i];
    ctx.globalAlpha = ease(progress, 0.35 + i * 0.05, 0.45 + i * 0.05);
    ctx.textBaseline = 'middle';
    if (isRow && score !== null && score !== undefined) {
      ctx.fillStyle = C.ink;
      ctx.font = font(fonts.small);
      ctx.textAlign = 'left';
      ctx.fillText(env.t(`${K}.similarTo`), stripX + stripW + fonts.small, y + rowH / 2 - fonts.small * 0.8);
      ctx.font = font(fonts.title, 700);
      ctx.fillStyle = i === 1 ? C.accent : C.warning;
      ctx.fillText(formatNumber(env, Number(score.toFixed(2)), 2), stripX + stripW + fonts.small, y + rowH / 2 + fonts.small * 0.6);
    } else if (score !== null && score !== undefined) {
      // Khổ dọc: điểm giống đặt đè góc phải lưới, nền tối cho dễ đọc.
      const label = `${env.t(`${K}.similarTo`)} ${formatNumber(env, Number(score.toFixed(2)), 2)}`;
      ctx.font = font(fonts.small, 700);
      const w = ctx.measureText(label).width + fonts.small;
      ctx.fillStyle = C.subtitleBg;
      ctx.fillRect(stripX + stripW - w, y + (rowH - stripH) / 2, w, fonts.small * 1.6);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.fillText(label, stripX + stripW - w + fonts.small / 2, y + (rowH - stripH) / 2 + fonts.small * 0.8);
    }
  });
  ctx.globalAlpha = ease(progress, 0.3, 0.45);
  ctx.fillStyle = C.muted;
  ctx.font = font(fonts.small);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const dim = visual.items[0]?.values.length ?? 0;
  ctx.fillText(fitOneLine(ctx, env.t(`${K}.featureCaption`, { dim: formatNumber(env, dim) }), rect.w), rect.x + rect.w / 2, rect.y + rect.h - captionH / 2);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
};

function drawLegend(ctx: Ctx, names: readonly string[], x: number, y: number, maxW: number, env: PaintEnv): void {
  const { fonts } = env.layout;
  ctx.font = font(fonts.small, 600);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  names.forEach((name, i) => {
    const cy = y + i * fonts.small * 1.6;
    ctx.fillStyle = classColor(i);
    ctx.beginPath();
    ctx.arc(x + fonts.small * 0.4, cy, fonts.small * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.ink;
    ctx.fillText(fitOneLine(ctx, name, maxW - fonts.small * 1.2), x + fonts.small * 1.1, cy);
  });
}

/** Bản đồ 2D: mỗi ảnh một chấm theo màu lớp; vài ảnh minh họa đặt cạnh chấm của nó. */
export const paintEmbedding: Painter<'embedding'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const isRow = rect.w > rect.h;
  const legendW = isRow ? rect.w * 0.26 : rect.w;
  const legendH = isRow ? 0 : visual.classNames.length * fonts.small * 1.6 + fonts.small;
  const side = isRow ? Math.min(rect.h, rect.w - legendW - fonts.body) : Math.min(rect.w, rect.h - legendH);
  const plot = { x: isRow ? rect.x + (rect.w - legendW - side) / 2 : rect.x + (rect.w - side) / 2, y: rect.y + (isRow ? (rect.h - side) / 2 : 0), w: side, h: side };
  ctx.fillStyle = C.surface;
  ctx.strokeStyle = C.rule;
  ctx.lineWidth = 2;
  ctx.fillRect(plot.x, plot.y, plot.w, plot.h);
  ctx.strokeRect(plot.x, plot.y, plot.w, plot.h);
  const pad = side * 0.06;
  const at = (p: { x: number; y: number }) => ({ x: plot.x + pad + p.x * (side - pad * 2), y: plot.y + pad + (1 - p.y) * (side - pad * 2) });
  const dot = Math.max(3, side * 0.012);
  const n = visual.points.length;
  visual.points.forEach((p, i) => {
    ctx.globalAlpha = ease(progress, 0.02 + (i / Math.max(1, n)) * 0.3, 0.05 + (i / Math.max(1, n)) * 0.3) * 0.85;
    const { x, y } = at(p);
    ctx.fillStyle = classColor(p.label);
    ctx.beginPath();
    ctx.arc(x, y, dot, 0, Math.PI * 2);
    ctx.fill();
  });
  const thumb = side * 0.16;
  visual.highlights.forEach((id, i) => {
    const p = visual.points.find((q) => q.id === id);
    const img = imageSource(env, id);
    if (!p) return;
    ctx.globalAlpha = ease(progress, 0.4 + i * 0.06, 0.5 + i * 0.06);
    const { x, y } = at(p);
    ctx.strokeStyle = classColor(p.label);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, dot * 2.2, 0, Math.PI * 2);
    ctx.stroke();
    // Ảnh đặt lệch vào phía trong bản đồ để không tràn ra ngoài khung.
    const tx = Math.min(Math.max(x + dot * 3, plot.x), plot.x + plot.w - thumb);
    const ty = Math.min(Math.max(y - thumb - dot * 3, plot.y), plot.y + plot.h - thumb);
    if (img) ctx.drawImage(img, tx, ty, thumb, thumb);
    ctx.strokeRect(tx, ty, thumb, thumb);
  });
  ctx.globalAlpha = ease(progress, 0, 0.15);
  if (isRow) drawLegend(ctx, visual.classNames, plot.x + plot.w + fonts.body, plot.y + fonts.small, legendW - fonts.body, env);
  else drawLegend(ctx, visual.classNames, rect.x, plot.y + plot.h + fonts.small, rect.w, env);
  ctx.fillStyle = C.muted;
  ctx.font = font(Math.round(fonts.small * 0.85));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  if (isRow) ctx.fillText(fitOneLine(ctx, env.t(`${K}.mapCaption`), legendW), plot.x + plot.w + fonts.body + legendW / 2 - fonts.body / 2, plot.y + plot.h - fonts.small * 1.2);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
};
