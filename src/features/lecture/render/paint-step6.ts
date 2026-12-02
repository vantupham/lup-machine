/** Hình cho Bước 6 "Sử dụng" (ảnh mới, ảnh lạ) và cảnh ghi chép của học sinh. */
import { drawLines, ease, font, wrapToWidth, type Ctx } from './canvas-text';
import { classColor, VIDEO_COLORS as C } from './palette';
import { formatNumber, type PaintEnv, type Painter } from './paint-env';
import type { Rect } from './frame-layout';
import { drawPhoto, drawProbGroup } from './paint-step45';

const K = 'lecture.canvas';

const argmax = (values: readonly number[]) => values.reduce((best, v, i) => (v > (values[best] ?? -Infinity) ? i : best), 0);

/** Bố cục chung: ảnh (hoặc ô xám) bên trái / trên, thanh xác suất bên phải / dưới. */
function split(rect: Rect, fonts: PaintEnv['layout']['fonts']): { photo: Rect; bars: Rect } {
  const isRow = rect.w > rect.h;
  // Khổ ngang chừa đáy cho nhãn Đúng / Sai (hoặc nhãn ảnh xám) dưới ảnh.
  const side = isRow ? Math.min(rect.h * 0.7, rect.w * 0.36) : Math.min(rect.w * 0.7, rect.h * 0.42);
  const photo = isRow ? { x: rect.x, y: rect.y + (rect.h - side) / 2, w: side, h: side } : { x: rect.x + (rect.w - side) / 2, y: rect.y, w: side, h: side };
  const bars = isRow
    ? { x: photo.x + side + fonts.body * 1.5, y: rect.y + rect.h * 0.15, w: rect.w - side - fonts.body * 1.5, h: rect.h * 0.7 }
    : { x: rect.x, y: photo.y + side + fonts.body * 2.2, w: rect.w, h: rect.h - side - fonts.body * 2.2 };
  return { photo, bars };
}

/** Nhãn Đúng / Sai dưới ảnh. */
function drawBadge(ctx: Ctx, env: PaintEnv, photo: Rect, isRight: boolean): void {
  const { fonts } = env.layout;
  const label = env.t(isRight ? `${K}.rightBadge` : `${K}.wrongBadge`);
  ctx.font = font(fonts.small, 700);
  const w = ctx.measureText(label).width + fonts.small * 1.4;
  const h = fonts.small * 1.7;
  const x = photo.x + (photo.w - w) / 2;
  const y = photo.y + photo.h + fonts.small * 0.4;
  ctx.fillStyle = isRight ? C.accent : C.danger;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2);
  ctx.textAlign = 'left';
}

/** Ảnh mới: ảnh Kiểm tra thật, xác suất từng lớp, nhãn Đúng / Sai. */
export const paintNewImage: Painter<'new-image'> = (ctx, visual, rect, progress, env) => {
  const { photo, bars } = split(rect, env.layout.fonts);
  const predicted = argmax(visual.probabilities);
  ctx.globalAlpha = ease(progress, 0, 0.1);
  drawPhoto(ctx, env, visual.imageId, photo, classColor(visual.actual));
  const reveal = ease(progress, 0.2, 0.35);
  drawProbGroup(ctx, env, bars, env.t(`${K}.actualLabel`, { name: visual.classNames[visual.actual] ?? '' }), visual.probabilities, predicted, Number.NaN, visual.classNames, reveal);
  ctx.globalAlpha = ease(progress, 0.35, 0.45);
  drawBadge(ctx, env, photo, predicted === visual.actual);
  ctx.globalAlpha = 1;
};

/** Ảnh lạ: ô toàn màu xám (đúng ảnh đã đưa vào mô hình) và xác suất máy vẫn gán cho các lớp. */
export const paintOddImage: Painter<'odd-image'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const { photo, bars } = split(rect, fonts);
  ctx.globalAlpha = ease(progress, 0, 0.1);
  ctx.fillStyle = `rgb(${visual.gray}, ${visual.gray}, ${visual.gray})`;
  ctx.fillRect(photo.x, photo.y, photo.w, photo.h);
  ctx.strokeStyle = C.warning;
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.strokeRect(photo.x, photo.y, photo.w, photo.h);
  ctx.setLineDash([]);
  ctx.fillStyle = C.muted;
  ctx.font = font(fonts.small);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(env.t(`${K}.grayLabel`, { value: formatNumber(env, visual.gray) }), photo.x + photo.w / 2, photo.y + photo.h + fonts.small * 0.4);
  ctx.textAlign = 'left';
  const predicted = argmax(visual.probabilities);
  drawProbGroup(ctx, env, bars, env.t(`${K}.predicted`), visual.probabilities, predicted, Number.NaN, visual.classNames, ease(progress, 0.2, 0.35));
  ctx.globalAlpha = 1;
};

/** Ghi chép của học sinh: trang sổ có dòng kẻ, chữ lớn. */
export const paintNotes: Painter<'notes'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  ctx.globalAlpha = ease(progress, 0, 0.15);
  ctx.fillStyle = C.surface;
  ctx.strokeStyle = C.rule;
  ctx.lineWidth = 2;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  const pad = fonts.body;
  ctx.fillStyle = C.accent;
  ctx.font = font(fonts.small, 700);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(env.t(`${K}.notesTitle`, { n: visual.step }), rect.x + pad, rect.y + pad * 0.8);
  // Chữ thu nhỏ cho vừa trang; dòng kẻ như vở.
  const area = { x: rect.x + pad, y: rect.y + pad * 2.4, w: rect.w - pad * 2, h: rect.h - pad * 3.2 };
  const quoted = `“${visual.text}”`;
  let size = fonts.body;
  for (; size > 12; size--) {
    ctx.font = font(size);
    if (wrapToWidth(ctx, quoted, area.w).length * size * 1.6 <= area.h) break;
  }
  // Ngắt dòng lại đúng cỡ chữ cuối cùng; vẫn dài thì chỉ vẽ số dòng vừa trang.
  ctx.font = font(size);
  const lines = wrapToWidth(ctx, quoted, area.w).slice(0, Math.max(1, Math.floor(area.h / (size * 1.6))));
  const lineH = size * 1.6;
  ctx.strokeStyle = C.rule;
  ctx.lineWidth = 1;
  for (let y = area.y + lineH; y < area.y + area.h; y += lineH) {
    ctx.beginPath();
    ctx.moveTo(area.x, y);
    ctx.lineTo(area.x + area.w, y);
    ctx.stroke();
  }
  ctx.fillStyle = C.ink;
  ctx.font = font(size);
  drawLines(ctx, lines, area.x, area.y + lineH - size * 1.25, lineH);
  ctx.globalAlpha = 1;
};
