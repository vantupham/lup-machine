/** Hình cho các cảnh Bước 4–5 dựng từ mô hình thật: một bước học, ảnh tiêu biểu, ảnh đoán sai, CAM. */
import { ease, fitOneLine, font, type Ctx } from './canvas-text';
import { classColor, VIDEO_COLORS as C } from './palette';
import { formatNumber, formatPercent, imageSource, type PaintEnv, type Painter } from './paint-env';
import type { Rect } from './frame-layout';
import { confidenceDigits } from '../lecture-script';

const K = 'lecture.canvas';

/** Ảnh vuông có viền màu; thiếu ảnh (chưa tải / lỗi làm mờ) thì ô xám. */
export function drawPhoto(ctx: Ctx, env: PaintEnv, id: string, box: Rect, border: string): void {
  const img = imageSource(env, id);
  if (img) ctx.drawImage(img, box.x, box.y, box.w, box.h);
  else {
    ctx.fillStyle = C.rule;
    ctx.fillRect(box.x, box.y, box.w, box.h);
  }
  ctx.strokeStyle = border;
  ctx.lineWidth = 4;
  ctx.strokeRect(box.x, box.y, box.w, box.h);
}

/** Nhóm thanh xác suất theo lớp, tô đậm lớp đúng; tiêu đề và sai số ở trên. */
export function drawProbGroup(ctx: Ctx, env: PaintEnv, box: Rect, title: string, proba: readonly number[], label: number, loss: number, names: readonly string[], reveal: number): void {
  const { fonts } = env.layout;
  ctx.globalAlpha = reveal;
  ctx.fillStyle = C.ink;
  ctx.font = font(fonts.small, 700);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(title, box.x, box.y);
  // Không có sai số (ảnh mới, ảnh lạ) thì không hiện dòng sai số.
  if (Number.isFinite(loss)) {
    ctx.fillStyle = C.danger;
    ctx.font = font(fonts.small, 600);
    ctx.textAlign = 'right';
    ctx.fillText(env.t(`${K}.lossValue`, { value: formatNumber(env, Number(loss.toFixed(2)), 2) }), box.x + box.w, box.y);
  }
  const top = box.y + fonts.small * 1.8;
  const rowH = Math.min((box.h - fonts.small * 1.8) / Math.max(1, names.length), fonts.body * 2.4);
  const valueW = fonts.small * 4;
  const nameW = Math.min(box.w * 0.38, fonts.small * 9);
  names.forEach((name, k) => {
    const y = top + k * rowH;
    const barH = Math.max(6, rowH * 0.55);
    const p = proba[k] ?? 0;
    ctx.fillStyle = k === label ? classColor(k) : C.muted;
    ctx.font = font(fonts.small, k === label ? 700 : 400);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(fitOneLine(ctx, name, nameW - 6), box.x, y + rowH / 2);
    ctx.fillStyle = C.rule;
    ctx.fillRect(box.x + nameW, y + (rowH - barH) / 2, box.w - nameW - valueW, barH);
    ctx.fillStyle = k === label ? classColor(k) : C.muted;
    ctx.fillRect(box.x + nameW, y + (rowH - barH) / 2, (box.w - nameW - valueW) * p, barH);
    ctx.fillStyle = C.ink;
    ctx.fillText(formatPercent(env, p, confidenceDigits(p)), box.x + box.w - valueW + fonts.small * 0.3, y + rowH / 2);
  });
  ctx.globalAlpha = 1;
}

/** Một bước học: ảnh thật bên trái, xác suất trước / sau một lần chỉnh trọng số bên phải. */
export const paintLearningStep: Painter<'learning-step'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const isRow = rect.w > rect.h;
  const side = isRow ? Math.min(rect.h * 0.7, rect.w * 0.28) : Math.min(rect.w * 0.6, rect.h * 0.3);
  const photo = isRow ? { x: rect.x, y: rect.y + (rect.h - side) / 2, w: side, h: side } : { x: rect.x + (rect.w - side) / 2, y: rect.y, w: side, h: side };
  ctx.globalAlpha = ease(progress, 0, 0.1);
  drawPhoto(ctx, env, visual.imageId, photo, classColor(visual.label));
  ctx.fillStyle = classColor(visual.label);
  ctx.font = font(fonts.small, 700);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(fitOneLine(ctx, visual.classNames[visual.label] ?? '', side), photo.x + side / 2, photo.y + side + fonts.small * 0.4);
  const area = isRow
    ? { x: photo.x + side + fonts.body * 1.5, y: rect.y, w: rect.w - side - fonts.body * 1.5, h: rect.h }
    : { x: rect.x, y: photo.y + side + fonts.small * 2.2, w: rect.w, h: rect.h - side - fonts.small * 2.2 };
  const half = (area.h - fonts.body) / 2;
  // Nhiều lớp: chỉ hiện lớp đúng và các lớp máy tin nhất sau bước học (cùng thứ tự ở cả hai nhóm).
  const shown = [visual.label, ...visual.classNames.map((_, k) => k).filter((k) => k !== visual.label).sort((a, b) => (visual.after[b] ?? 0) - (visual.after[a] ?? 0))]
    .slice(0, MAX_PROB_ROWS)
    .sort((a, b) => a - b);
  const pick = (values: readonly number[]) => shown.map((k) => values[k] ?? 0);
  const names = shown.map((k) => visual.classNames[k] ?? '');
  const label = shown.indexOf(visual.label);
  drawProbGroup(ctx, env, { ...area, h: half }, env.t(`${K}.probBefore`), pick(visual.before), label, visual.lossBefore, names, ease(progress, 0.08, 0.2));
  drawProbGroup(ctx, env, { ...area, y: area.y + half + fonts.body, h: half }, env.t(`${K}.probAfter`), pick(visual.after), label, visual.lossAfter, names, ease(progress, 0.4, 0.55));
  ctx.textAlign = 'left';
};

/** Ảnh tiêu biểu: mỗi lớp một hàng (tên lớp, các ảnh điểm cao nhất). */
export const paintPrototypes: Painter<'prototypes'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const n = Math.max(1, visual.classNames.length);
  const rowH = rect.h / n;
  const perRow = Math.max(1, ...visual.images.map((ids) => ids.length));
  const nameH = fonts.small * 1.6;
  const size = Math.max(0, Math.min(rowH - nameH - fonts.small * 0.5, (rect.w - fonts.small * (perRow - 1)) / perRow));
  visual.classNames.forEach((name, i) => {
    const y = rect.y + i * rowH;
    ctx.globalAlpha = ease(progress, 0.03 + i * 0.08, 0.15 + i * 0.08);
    ctx.fillStyle = classColor(i);
    ctx.font = font(fonts.small, 700);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(fitOneLine(ctx, name, rect.w), rect.x, y);
    (visual.images[i] ?? []).forEach((id, k) => drawPhoto(ctx, env, id, { x: rect.x + k * (size + fonts.small), y: y + nameH, w: size, h: size }, classColor(i)));
  });
  ctx.globalAlpha = 1;
};

/** Ảnh đoán sai: mỗi thẻ một ảnh, dòng "Thật" và "Máy đoán (độ tin)". */
export const paintMistakes: Painter<'mistakes'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const count = visual.items.length;
  const isRow = rect.w > rect.h;
  const cols = isRow ? Math.min(4, count) : Math.min(2, count);
  const rows = Math.ceil(count / cols);
  const captionH = fonts.small * 4.2;
  const cellW = (rect.w - fonts.body * (cols - 1)) / cols;
  const cellH = (rect.h - fonts.body * (rows - 1)) / rows;
  const size = Math.max(0, Math.min(cellW, cellH - captionH));
  visual.items.forEach((item, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = rect.x + col * (cellW + fonts.body) + (cellW - size) / 2;
    const y = rect.y + row * (cellH + fonts.body);
    ctx.globalAlpha = ease(progress, 0.03 + i * 0.07, 0.15 + i * 0.07);
    drawPhoto(ctx, env, item.imageId, { x, y, w: size, h: size }, C.danger);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = font(fonts.small, 600);
    ctx.fillStyle = classColor(item.actual);
    ctx.fillText(fitOneLine(ctx, env.t(`${K}.actualLabel`, { name: visual.classNames[item.actual] ?? '' }), cellW), x + size / 2, y + size + fonts.small * 0.3);
    // Ba dòng ngắn thay vì một dòng dài: tên lớp dài không làm mất phần trăm.
    ctx.fillStyle = C.danger;
    ctx.fillText(fitOneLine(ctx, env.t(`${K}.guessName`, { name: visual.classNames[item.predicted] ?? '' }), cellW), x + size / 2, y + size + fonts.small * 1.5);
    ctx.font = font(fonts.small, 400);
    ctx.fillText(env.t(`${K}.confidenceLabel`, { percent: formatPercent(env, item.confidence, confidenceDigits(item.confidence)) }), x + size / 2, y + size + fonts.small * 2.7);
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
};

const CAM_ALPHA = 0.6;
/** Lớp phủ 7 × 7 đã dựng, theo đúng mảng bản đồ: xuất video không tạo canvas mới ở mỗi khung hình. */
const overlayCache = new WeakMap<readonly number[], OffscreenCanvas>();
/** Cảnh Một bước học hiện tối đa ngần này lớp (lớp đúng + các lớp máy tin nhất). */
const MAX_PROB_ROWS = 5;

/**
 * Lớp phủ CAM: đỏ ủng hộ, xanh chống lại, độ đậm theo trị tuyệt đối. Có canvas phụ thì vẽ lưới 7 × 7
 * vào đó rồi phóng mịn (nội suy) như bản đồ trong Studio; không có thì vẽ từng ô.
 */
function drawCamOverlay(ctx: Ctx, map: readonly number[], side: number, box: Rect, reveal: number): void {
  const finite = map.map((v) => (Number.isFinite(v) ? v : 0));
  const maxAbs = Math.max(1e-9, ...finite.map((v) => Math.abs(v)));
  const rgba = (v: number) => {
    const s = Math.abs(v) / maxAbs;
    return v >= 0 ? [220, 38, 38, Math.round(255 * s * CAM_ALPHA)] : [37, 99, 235, Math.round(255 * s * CAM_ALPHA)];
  };
  if (typeof OffscreenCanvas !== 'undefined' && typeof ImageData !== 'undefined') {
    let small = overlayCache.get(map) ?? null;
    if (!small) {
      const fresh = new OffscreenCanvas(side, side);
      const sctx = fresh.getContext('2d');
      if (sctx) {
        const data = new Uint8ClampedArray(side * side * 4);
        finite.forEach((v, i) => data.set(rgba(v), i * 4));
        sctx.putImageData(new ImageData(data, side, side), 0, 0);
        overlayCache.set(map, fresh);
        small = fresh;
      }
    }
    if (small) {
      ctx.globalAlpha = reveal;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(small, box.x, box.y, box.w, box.h);
      ctx.globalAlpha = 1;
      return;
    }
  }
  const cell = box.w / side;
  finite.forEach((v, i) => {
    const [r, g, b, a] = rgba(v);
    ctx.globalAlpha = reveal * ((a ?? 0) / 255);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(box.x + (i % side) * cell, box.y + Math.floor(i / side) * cell, cell, cell);
  });
  ctx.globalAlpha = 1;
}

/** CAM: ảnh thật phủ lưới 7 × 7, đỏ ủng hộ lớp máy đoán, xanh chống lại (độ đậm theo trị tuyệt đối). */
export const paintCam: Painter<'cam'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const isRow = rect.w > rect.h;
  const textH = fonts.small * 4.5;
  const side = isRow ? Math.min(rect.h, rect.w * 0.5) : Math.min(rect.w, rect.h - textH);
  const photo = { x: isRow ? rect.x + rect.w * 0.08 : rect.x + (rect.w - side) / 2, y: rect.y + (isRow ? (rect.h - side) / 2 : 0), w: side, h: side };
  const isMistake = visual.actual !== visual.predicted;
  drawPhoto(ctx, env, visual.imageId, photo, isMistake ? C.danger : C.accent);
  drawCamOverlay(ctx, visual.map, visual.side, photo, ease(progress, 0.1, 0.3));
  ctx.globalAlpha = ease(progress, 0.2, 0.35);
  const name = (k: number) => visual.classNames[k] ?? '';
  const tx = isRow ? photo.x + side + fonts.body * 1.5 : rect.x;
  const tw = isRow ? rect.x + rect.w - tx : rect.w;
  let ty = isRow ? photo.y + side * 0.3 : photo.y + side + fonts.small;
  ctx.textAlign = isRow ? 'left' : 'center';
  const ax = isRow ? tx : rect.x + rect.w / 2;
  ctx.textBaseline = 'top';
  ctx.font = font(fonts.body, 700);
  ctx.fillStyle = classColor(visual.actual);
  ctx.fillText(fitOneLine(ctx, env.t(`${K}.actualLabel`, { name: name(visual.actual) }), tw), ax, ty);
  ty += fonts.body * 1.5;
  ctx.fillStyle = isMistake ? C.danger : C.accent;
  ctx.fillText(fitOneLine(ctx, env.t(`${K}.guessLabel`, { name: name(visual.predicted), percent: formatPercent(env, visual.confidence, confidenceDigits(visual.confidence)) }), tw), ax, ty);
  ty += fonts.body * 1.7;
  ctx.font = font(fonts.small);
  ctx.fillStyle = C.muted;
  ctx.fillText(fitOneLine(ctx, env.t(`${K}.camLegend`, { name: name(visual.predicted) }), tw), ax, ty);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
};
