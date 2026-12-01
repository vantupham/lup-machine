/** Hình cho các cảnh Bước 2 "Kiểm tra dữ liệu": bảng soát, cặp ảnh gần trùng thật, độ sáng nền. */
import { ease, fitOneLine, font, wrapToWidth, drawLines, type Ctx } from './canvas-text';
import { classColor, VIDEO_COLORS as C } from './palette';
import { formatNumber, imageSource, type PaintEnv, type Painter } from './paint-env';
import type { Rect } from './frame-layout';

const K = 'lecture.canvas';
const MAX_TEXT_LINES = 3;

/** Ngắt chữ cho vừa tối đa 3 dòng: thu nhỏ chữ trước, vẫn dài thì dòng cuối có "…". */
function fitLines(ctx: Ctx, text: string, maxWidth: number, size: number, weight: 400 | 600 | 700, minSize: number): { lines: string[]; size: number } {
  let current = size;
  for (; current > minSize; current--) {
    ctx.font = font(current, weight);
    if (wrapToWidth(ctx, text, maxWidth).length <= MAX_TEXT_LINES) break;
  }
  ctx.font = font(current, weight);
  const lines = wrapToWidth(ctx, text, maxWidth);
  if (lines.length <= MAX_TEXT_LINES) return { lines, size: current };
  const kept = lines.slice(0, MAX_TEXT_LINES);
  kept[MAX_TEXT_LINES - 1] = fitOneLine(ctx, `${kept[MAX_TEXT_LINES - 1]} ${lines.slice(MAX_TEXT_LINES).join(' ')}`, maxWidth);
  return { lines: kept, size: current };
}

/** Dấu đạt (vòng xanh có dấu tích vẽ bằng nét) hoặc chưa đạt (vòng cam có dấu chấm than). */
function drawMark(ctx: Ctx, cx: number, cy: number, r: number, ok: boolean): void {
  ctx.fillStyle = ok ? C.accent : C.warning;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, r * 0.22);
  if (ok) {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.45, cy);
    ctx.lineTo(cx - r * 0.1, cy + r * 0.35);
    ctx.lineTo(cx + r * 0.5, cy - r * 0.35);
    ctx.stroke();
  } else {
    ctx.fillRect(cx - r * 0.1, cy - r * 0.5, r * 0.2, r * 0.6);
    ctx.fillRect(cx - r * 0.1, cy + r * 0.25, r * 0.2, r * 0.2);
  }
}

/** Bảng soát dữ liệu: mỗi quy tắc một dòng, dấu đạt / chưa đạt và câu có số thật. */
export const paintQuality: Painter<'quality'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const rowH = Math.min(rect.h / Math.max(1, visual.rows.length), fonts.body * 4);
  const r = fonts.body * 0.6;
  const top = rect.y + (rect.h - rowH * visual.rows.length) / 2;
  visual.rows.forEach((row, i) => {
    ctx.globalAlpha = ease(progress, 0.04 + i * 0.06, 0.12 + i * 0.06);
    const cy = top + i * rowH + rowH / 2;
    drawMark(ctx, rect.x + r, cy, r, row.ok);
    ctx.fillStyle = row.ok ? C.ink : C.warning;
    ctx.textAlign = 'left';
    const { lines, size } = fitLines(ctx, row.text, rect.w - r * 3, fonts.body, row.ok ? 400 : 600, Math.round(fonts.small * 0.85));
    const lineH = size * 1.25;
    drawLines(ctx, lines, rect.x + r * 3, cy - (lines.length * lineH) / 2, lineH);
  });
  ctx.globalAlpha = 1;
};

/** Thẻ số nhỏ: con số lớn và nhãn bên dưới (màu cảnh báo khi > 0). */
function drawCountCard(ctx: Ctx, box: Rect, value: number, label: string, env: PaintEnv): void {
  const { fonts } = env.layout;
  ctx.fillStyle = C.surface;
  ctx.strokeStyle = C.rule;
  ctx.lineWidth = 2;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.strokeRect(box.x, box.y, box.w, box.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = value > 0 ? C.danger : C.accent;
  ctx.font = font(Math.round(Math.min(fonts.hero * 0.5, box.h * 0.4)), 700);
  ctx.fillText(formatNumber(env, value), box.x + box.w / 2, box.y + box.h * 0.38);
  ctx.fillStyle = C.ink;
  const { lines, size } = fitLines(ctx, label, box.w * 0.9, Math.round(fonts.small * 0.9), 400, 11);
  drawLines(ctx, lines, box.x + box.w / 2, box.y + box.h * 0.58, size * 1.15);
  ctx.textAlign = 'left';
}

/** Một cặp ảnh gần trùng: hai ảnh cạnh nhau, chú thích loại (rò rỉ / cùng tập) và số bit khác nhau. */
function drawPair(ctx: Ctx, box: Rect, pair: { a: string; b: string; isLeak: boolean; diff: number }, env: PaintEnv): void {
  const { fonts } = env.layout;
  const captionH = fonts.small * 2.6;
  const size = Math.max(0, Math.min((box.w - fonts.small) / 2, box.h - captionH));
  const x0 = box.x + (box.w - size * 2 - fonts.small) / 2;
  [pair.a, pair.b].forEach((id, k) => {
    const x = x0 + k * (size + fonts.small);
    const img = imageSource(env, id);
    if (img) ctx.drawImage(img, x, box.y, size, size);
    else {
      ctx.fillStyle = C.rule;
      ctx.fillRect(x, box.y, size, size);
    }
    ctx.strokeStyle = pair.isLeak ? C.danger : C.warning;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, box.y, size, size);
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = pair.isLeak ? C.danger : C.warning;
  ctx.font = font(fonts.small, 700);
  const cx = box.x + box.w / 2;
  ctx.fillText(fitOneLine(ctx, env.t(pair.isLeak ? `${K}.pairLeak` : `${K}.pairSame`), box.w), cx, box.y + size + fonts.small * 0.3);
  ctx.fillStyle = C.muted;
  ctx.font = font(Math.round(fonts.small * 0.85));
  ctx.fillText(env.t(`${K}.pairDiff`, { bits: formatNumber(env, pair.diff) }), cx, box.y + size + fonts.small * 1.5);
  ctx.textAlign = 'left';
}

/** Soi kỹ: hai thẻ đếm (rò rỉ, trùng cùng tập) và các cặp ảnh gần trùng thật đặt cạnh nhau. */
export const paintDataCheck: Painter<'data-check'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const isRow = rect.w > rect.h;
  const gap = fonts.body;
  const cardsArea: Rect = isRow ? { x: rect.x, y: rect.y, w: rect.w * 0.28, h: rect.h } : { x: rect.x, y: rect.y, w: rect.w, h: rect.h * 0.24 };
  const pairsArea: Rect = isRow
    ? { x: rect.x + cardsArea.w + gap, y: rect.y, w: rect.w - cardsArea.w - gap, h: rect.h }
    : { x: rect.x, y: rect.y + cardsArea.h + gap, w: rect.w, h: rect.h - cardsArea.h - gap };
  const cards = [
    { value: visual.leakPairs, label: env.t(`${K}.leakPairs`) },
    { value: visual.sameSplitPairs, label: env.t(`${K}.samePairs`) },
  ];
  cards.forEach((card, i) => {
    ctx.globalAlpha = ease(progress, i * 0.05, 0.12 + i * 0.05);
    const box = isRow
      ? { x: cardsArea.x, y: cardsArea.y + i * (cardsArea.h / 2 + gap / 2), w: cardsArea.w, h: cardsArea.h / 2 - gap / 2 }
      : { x: cardsArea.x + i * (cardsArea.w / 2 + gap / 2), y: cardsArea.y, w: cardsArea.w / 2 - gap / 2, h: cardsArea.h };
    drawCountCard(ctx, box, card.value, card.label, env);
  });
  ctx.globalAlpha = ease(progress, 0.15, 0.3);
  if (visual.pairs.length === 0) {
    drawMark(ctx, pairsArea.x + pairsArea.w / 2, pairsArea.y + pairsArea.h * 0.4, fonts.title, true);
    ctx.fillStyle = C.ink;
    ctx.font = font(fonts.body, 600);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(fitOneLine(ctx, env.t(`${K}.noPairs`), pairsArea.w), pairsArea.x + pairsArea.w / 2, pairsArea.y + pairsArea.h * 0.4 + fonts.title * 1.6);
  } else {
    const n = visual.pairs.length;
    visual.pairs.forEach((pair, i) => {
      const box = isRow
        ? { x: pairsArea.x + i * (pairsArea.w / n), y: pairsArea.y, w: pairsArea.w / n - gap / 2, h: pairsArea.h }
        : { x: pairsArea.x, y: pairsArea.y + i * (pairsArea.h / n), w: pairsArea.w, h: pairsArea.h / n - gap / 2 };
      drawPair(ctx, box, pair, env);
    });
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
};

const BRIGHTNESS_MAX = 255;

/** Độ sáng nền: mỗi lớp một hàng chấm trên thang 0–255; vạch ngưỡng tốt nhất của cặp lớp dễ tách nhất. */
export const paintBackgrounds: Painter<'backgrounds'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  ctx.font = font(fonts.small, 600);
  const labelW = Math.min(rect.w * 0.3, Math.max(0, ...visual.classNames.map((n) => ctx.measureText(n).width)) + fonts.small);
  const axisH = fonts.small * 3;
  const plot = { x: rect.x + labelW, y: rect.y, w: rect.w - labelW - fonts.small, h: rect.h - axisH };
  const n = Math.max(1, visual.classNames.length);
  const rowH = plot.h / n;
  const px = (v: number) => plot.x + (v / BRIGHTNESS_MAX) * plot.w;
  const dot = Math.max(3, Math.min(rowH * 0.12, fonts.small * 0.3));

  ctx.strokeStyle = C.rule;
  ctx.lineWidth = 1;
  visual.classNames.forEach((name, i) => {
    const cy = plot.y + i * rowH + rowH / 2;
    const isPair = visual.best !== null && (visual.best.a === i || visual.best.b === i);
    ctx.globalAlpha = 1;
    ctx.fillStyle = classColor(i);
    ctx.font = font(fonts.small, isPair ? 700 : 600);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(fitOneLine(ctx, name, labelW - fonts.small * 0.5), plot.x - fonts.small * 0.5, cy);
    ctx.beginPath();
    ctx.moveTo(plot.x, cy);
    ctx.lineTo(plot.x + plot.w, cy);
    ctx.stroke();
    const values = visual.values[i] ?? [];
    values.forEach((v, k) => {
      ctx.globalAlpha = ease(progress, 0.03 + (k / Math.max(1, values.length)) * 0.25, 0.06 + (k / Math.max(1, values.length)) * 0.25) * 0.75;
      // Lệch dọc nhẹ, cố định theo thứ tự, để các chấm trùng giá trị không đè lên nhau.
      const jitter = (((k * 37) % 11) / 10 - 0.5) * rowH * 0.5;
      ctx.fillStyle = classColor(i);
      ctx.beginPath();
      ctx.arc(px(v), cy + jitter, dot, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  ctx.globalAlpha = 1;
  ctx.fillStyle = C.muted;
  ctx.font = font(Math.round(fonts.small * 0.85));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const v of [0, 128, 255]) ctx.fillText(formatNumber(env, v), px(v), plot.y + plot.h + fonts.small * 0.3);
  ctx.fillText(fitOneLine(ctx, env.t(`${K}.backgroundsAxis`), plot.w), plot.x + plot.w / 2, plot.y + plot.h + fonts.small * 1.5);

  if (visual.best) {
    ctx.globalAlpha = ease(progress, 0.35, 0.5);
    ctx.strokeStyle = visual.best.isShortcut ? C.danger : C.muted;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(px(visual.best.cut), plot.y);
    ctx.lineTo(px(visual.best.cut), plot.y + plot.h);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = visual.best.isShortcut ? C.danger : C.muted;
    ctx.font = font(fonts.small, 700);
    ctx.textBaseline = 'bottom';
    ctx.fillText(env.t(`${K}.cutLabel`, { cut: formatNumber(env, Math.round(visual.best.cut)) }), px(visual.best.cut), plot.y + fonts.small * 1.2);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
};
