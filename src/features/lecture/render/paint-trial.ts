/**
 * Hình cho các cảnh của dự án không phải ảnh (âm thanh, tư thế, văn bản, bảng số):
 * mẫu thật, mẫu thành dãy số, điểm từng lần chạy, đặc trưng quan trọng, hồi quy, dự đoán một mẫu mới.
 */
import { drawLines, ease, fitOneLine, font, wrapToWidth, type Ctx } from './canvas-text';
import { classColor, VIDEO_COLORS as C } from './palette';
import { formatNumber, formatPercent, type PaintEnv, type Painter } from './paint-env';
import type { Rect } from './frame-layout';
import { drawProbGroup } from './paint-step45';
import { drawFigure } from './paint-figure';
import type { SampleShow } from '../lecture-script';

const K = 'lecture.canvas';

/** Số có độ dài vừa phải trên hình: tối đa 2 chữ số thập phân, số lớn bỏ phần lẻ. */
export function shortNumber(env: PaintEnv, value: number): string {
  if (!Number.isFinite(value)) return '—';
  return formatNumber(env, value, Math.abs(value) >= 100 ? 0 : 2);
}

/** Điểm theo thước đo: độ chính xác thành phần trăm, R² giữ 2 chữ số thập phân. */
function scoreText(env: PaintEnv, value: number, metric: 'accuracy' | 'r2'): string {
  return metric === 'accuracy' ? formatPercent(env, value, 0) : formatNumber(env, value, 2);
}

function drawTable(ctx: Ctx, show: Extract<SampleShow, { type: 'table' }>, rect: Rect, progress: number, env: PaintEnv): void {
  const { fonts } = env.layout;
  const cols = Math.max(1, show.columns.length);
  const rows = show.rows.length + 1;
  const rowH = Math.min(rect.h / rows, fonts.body * 2.2);
  const colW = rect.w / cols;
  const size = Math.max(10, Math.min(fonts.small, colW / 5));
  const top = rect.y + (rect.h - rowH * rows) / 2;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  show.columns.forEach((name, j) => {
    const isTarget = j === cols - 1;
    ctx.fillStyle = isTarget ? C.accent : C.primary;
    ctx.fillRect(rect.x + j * colW + 1, top, colW - 2, rowH - 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = font(size, 700);
    ctx.fillText(fitOneLine(ctx, name, colW - 8), rect.x + j * colW + colW / 2, top + rowH / 2);
  });
  show.rows.forEach((row, i) => {
    ctx.globalAlpha = ease(progress, 0.05 + i * 0.05, 0.15 + i * 0.05);
    const y = top + (i + 1) * rowH;
    ctx.fillStyle = i % 2 === 0 ? C.surface : C.paper;
    ctx.fillRect(rect.x, y, rect.w, rowH - 2);
    row.forEach((cell, j) => {
      ctx.fillStyle = j === cols - 1 ? C.accent : C.ink;
      ctx.font = font(size, j === cols - 1 ? 700 : 400);
      ctx.fillText(fitOneLine(ctx, cell, colW - 8), rect.x + j * colW + colW / 2, y + rowH / 2);
    });
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

/** Câu thật trong thẻ: vạch màu và tên lớp ở trên, câu (tối đa 2 dòng) bên dưới. */
function drawSentences(ctx: Ctx, show: Extract<SampleShow, { type: 'text' }>, rect: Rect, progress: number, env: PaintEnv): void {
  const { fonts } = env.layout;
  const n = Math.max(1, show.items.length);
  const gap = fonts.small * 0.6;
  const cardH = Math.min((rect.h - gap * (n - 1)) / n, fonts.body * 4.2);
  const top = rect.y + (rect.h - (cardH * n + gap * (n - 1))) / 2;
  const pad = fonts.small * 0.8;
  show.items.forEach((item, i) => {
    ctx.globalAlpha = ease(progress, 0.04 + i * 0.06, 0.16 + i * 0.06);
    const y = top + i * (cardH + gap);
    ctx.fillStyle = C.surface;
    ctx.fillRect(rect.x, y, rect.w, cardH);
    ctx.fillStyle = classColor(item.classIndex);
    ctx.fillRect(rect.x, y, Math.max(4, fonts.small * 0.3), cardH);
    ctx.font = font(fonts.small, 700);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(fitOneLine(ctx, show.classNames[item.classIndex] ?? '', rect.w - pad * 2), rect.x + pad * 1.5, y + pad * 0.6);
    const size = Math.max(10, Math.min(fonts.body, (cardH - fonts.small * 2) / 2.6));
    ctx.font = font(size);
    ctx.fillStyle = C.ink;
    const lines = wrapToWidth(ctx, `“${item.text}”`, rect.w - pad * 3);
    const shown = lines.length > 2 ? [lines[0] ?? '', fitOneLine(ctx, `${lines[1] ?? ''} …`, rect.w - pad * 3)] : lines;
    drawLines(ctx, shown, rect.x + pad * 1.5, y + pad * 0.6 + fonts.small * 1.4, size * 1.25);
  });
  ctx.globalAlpha = 1;
}

/** Mẫu vẽ được trong thẻ: tên lớp ở trên, hình bên dưới; một hàng (ngang) hoặc lưới 2 cột (dọc). */
function drawFigures(ctx: Ctx, show: Extract<SampleShow, { type: 'figures' }>, rect: Rect, progress: number, env: PaintEnv): void {
  const { fonts } = env.layout;
  const n = Math.max(1, show.items.length);
  const cols = rect.w > rect.h ? n : Math.min(2, n);
  const rows = Math.ceil(n / cols);
  const gap = fonts.small;
  const cardW = (rect.w - gap * (cols - 1)) / cols;
  const cardH = Math.min((rect.h - gap * (rows - 1)) / rows, cardW * 1.4);
  const top = rect.y + (rect.h - (cardH * rows + gap * (rows - 1))) / 2;
  const pad = fonts.small * 0.6;
  show.items.forEach((item, i) => {
    ctx.globalAlpha = ease(progress, 0.04 + i * 0.06, 0.16 + i * 0.06);
    const x = rect.x + (i % cols) * (cardW + gap);
    const y = top + Math.floor(i / cols) * (cardH + gap);
    const color = classColor(item.classIndex);
    ctx.fillStyle = C.surface;
    ctx.fillRect(x, y, cardW, cardH);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, cardW, Math.max(4, fonts.small * 0.3));
    ctx.font = font(fonts.small, 700);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(fitOneLine(ctx, show.classNames[item.classIndex] ?? '', cardW - pad * 2), x + pad, y + pad * 1.2);
    const figureTop = y + pad * 2 + fonts.small * 1.2;
    drawFigure(ctx, item.figure, { x: x + pad, y: figureTop, w: cardW - pad * 2, h: Math.max(0, y + cardH - pad - figureTop) }, color, ease(progress, 0.08 + i * 0.06, 0.3 + i * 0.06));
  });
  ctx.globalAlpha = 1;
}

/** Bước 1: vài mẫu thật của dự án. */
export const paintSample: Painter<'sample'> = (ctx, visual, rect, progress, env) => {
  switch (visual.show.type) {
    case 'table':
      return drawTable(ctx, visual.show, rect, progress, env);
    case 'text':
      return drawSentences(ctx, visual.show, rect, progress, env);
    case 'figures':
      return drawFigures(ctx, visual.show, rect, progress, env);
  }
};

/** Bước 3: một mẫu thành dãy số — mỗi hàng: tên, giá trị gốc → con số máy dùng, thanh độ lớn. */
export const paintVector: Painter<'vector'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  ctx.fillStyle = C.ink;
  ctx.font = font(fonts.small, 700);
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(fitOneLine(ctx, visual.caption, rect.w), rect.x, rect.y);
  const hidden = visual.total - visual.cells.length;
  const rows = visual.cells.length + (hidden > 0 ? 1 : 0);
  const top = rect.y + fonts.small * 2;
  const rowH = Math.min((rect.y + rect.h - top) / Math.max(1, rows), fonts.body * 2);
  const size = Math.max(10, Math.min(fonts.small, rowH * 0.6));
  const labelW = rect.w * 0.4;
  const valueW = rect.w * 0.16;
  const barX = rect.x + labelW + valueW;
  const barW = rect.w - labelW - valueW;
  const maxAbs = Math.max(1e-9, ...visual.cells.map((c) => Math.abs(c.value)));
  visual.cells.forEach((cell, i) => {
    const y = top + i * rowH + rowH / 2;
    ctx.globalAlpha = ease(progress, 0.04 + i * 0.03, 0.14 + i * 0.03);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = font(size);
    ctx.fillStyle = C.muted;
    const label = cell.from === null ? cell.label : `${cell.label}: ${cell.from}`;
    ctx.fillText(fitOneLine(ctx, label, labelW - 8), rect.x, y);
    ctx.font = font(size, 700);
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'right';
    ctx.fillText(`→ ${shortNumber(env, cell.value)}`, barX - 8, y);
    const mid = barX + barW / 2;
    const len = (Math.abs(cell.value) / maxAbs) * (barW / 2) * ease(progress, 0.2, 0.45);
    ctx.fillStyle = cell.value >= 0 ? C.primary : C.warning;
    ctx.fillRect(cell.value >= 0 ? mid : mid - len, y - rowH * 0.25, len, rowH * 0.5);
    ctx.fillStyle = C.rule;
    ctx.fillRect(mid - 1, y - rowH * 0.4, 2, rowH * 0.8);
  });
  if (hidden > 0) {
    ctx.globalAlpha = ease(progress, 0.3, 0.4);
    ctx.fillStyle = C.muted;
    ctx.font = font(size);
    ctx.textAlign = 'left';
    ctx.fillText(env.t(`${K}.moreNumbers`, { count: hidden, value: formatNumber(env, hidden) }), rect.x, top + visual.cells.length * rowH + rowH / 2);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
};

/** Bước 4: cột đôi Huấn luyện / Kiểm tra cho từng lần chạy; tên mô hình của lần cuối ở trên. */
export const paintTrials: Painter<'trials'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  ctx.fillStyle = C.ink;
  ctx.font = font(fonts.small, 700);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(fitOneLine(ctx, visual.model, rect.w * 0.6), rect.x, rect.y);
  const legend = [
    { label: env.t(`${K}.train`), color: C.primary },
    { label: env.t(`${K}.test`), color: C.warning },
  ];
  let lx = rect.x + rect.w;
  ctx.font = font(fonts.small);
  ctx.textAlign = 'right';
  for (const item of [...legend].reverse()) {
    ctx.fillStyle = C.ink;
    ctx.fillText(item.label, lx, rect.y);
    lx -= ctx.measureText(item.label).width + fonts.small * 0.4;
    ctx.fillStyle = item.color;
    ctx.fillRect(lx - fonts.small, rect.y + fonts.small * 0.15, fonts.small * 0.8, fonts.small * 0.8);
    lx -= fonts.small * 1.8;
  }
  const area = { x: rect.x, y: rect.y + fonts.small * 3.2, w: rect.w, h: rect.h - fonts.small * 5.2 };
  // R² có thể âm: trục dọc bắt đầu từ 0, cột âm vẽ như 0 (nhãn vẫn ghi số thật).
  const py = (v: number) => area.y + (1 - Math.min(1, Math.max(0, v))) * area.h;
  ctx.fillStyle = C.rule;
  ctx.fillRect(area.x, py(0), area.w, 2);
  const slot = area.w / Math.max(1, visual.runs.length);
  const barW = Math.min(slot * 0.32, fonts.body * 3);
  visual.runs.forEach((run, i) => {
    const grow = ease(progress, 0.03 + i * 0.04, 0.2 + i * 0.04);
    const cx = area.x + i * slot + slot / 2;
    const bars = [
      { value: run.train, color: C.primary, x: cx - barW - 2 },
      { value: run.test, color: C.warning, x: cx + 2 },
    ];
    ctx.font = font(Math.max(10, Math.min(fonts.small, barW * 0.45)), 600);
    ctx.textAlign = 'center';
    for (const bar of bars) {
      if (bar.value === null) continue;
      const top = py(bar.value * grow);
      ctx.fillStyle = bar.color;
      ctx.fillRect(bar.x, top, barW, py(0) - top);
      ctx.fillStyle = C.ink;
      ctx.textBaseline = 'bottom';
      ctx.fillText(scoreText(env, bar.value, visual.metric), bar.x + barW / 2, top - 4);
    }
    ctx.textBaseline = 'top';
    ctx.font = font(fonts.small, i === visual.runs.length - 1 ? 700 : 400);
    ctx.fillStyle = C.ink;
    ctx.fillText(env.t(`${K}.run`, { n: run.number }), cx, py(0) + 8);
  });
  ctx.textAlign = 'left';
};

/** Bước 5: thanh ngang cho các đặc trưng quan trọng nhất (dài nhất ở trên). */
export const paintImportance: Painter<'importance'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const n = Math.max(1, visual.items.length);
  const rowH = Math.min(rect.h / n, fonts.body * 2.6);
  const top = rect.y + (rect.h - rowH * n) / 2;
  const labelW = rect.w * 0.38;
  const max = Math.max(1e-9, ...visual.items.map((i) => i.value));
  visual.items.forEach((item, i) => {
    const y = top + i * rowH + rowH / 2;
    ctx.globalAlpha = ease(progress, 0.03 + i * 0.05, 0.15 + i * 0.05);
    ctx.font = font(fonts.small, i === 0 ? 700 : 400);
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(fitOneLine(ctx, item.label, labelW - 12), rect.x + labelW - 12, y);
    const w = (rect.w - labelW) * (item.value / max) * ease(progress, 0.1 + i * 0.05, 0.35 + i * 0.05);
    ctx.fillStyle = i === 0 ? C.accent : C.primary;
    ctx.fillRect(rect.x + labelW, y - rowH * 0.3, w, rowH * 0.6);
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
};

/** Bước 5 (hồi quy): chấm (thật, dự đoán) và đường chéo "đoán đúng tuyệt đối". */
export const paintRegression: Painter<'regression'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const values = visual.points.flatMap((p) => [p.actual, p.predicted]).filter(Number.isFinite);
  const lo = values.length > 0 ? Math.min(...values) : 0;
  const hi = values.length > 0 ? Math.max(...values) : 1;
  const span = hi - lo || 1;
  const side = Math.min(rect.w, rect.h) - fonts.small * 3;
  const box = { x: rect.x + (rect.w - side) / 2 + fonts.small, y: rect.y, w: side, h: side };
  const px = (v: number) => box.x + ((v - lo) / span) * box.w;
  const py = (v: number) => box.y + box.h - ((v - lo) / span) * box.h;
  ctx.strokeStyle = C.rule;
  ctx.lineWidth = 2;
  ctx.strokeRect(box.x, box.y, box.w, box.h);
  ctx.globalAlpha = ease(progress, 0, 0.15);
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = C.accent;
  ctx.beginPath();
  ctx.moveTo(box.x, box.y + box.h);
  ctx.lineTo(box.x + box.w, box.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const r = Math.max(3, fonts.small * 0.28);
  visual.points.forEach((p, i) => {
    ctx.globalAlpha = ease(progress, 0.1 + (i / Math.max(1, visual.points.length)) * 0.3, 0.2 + (i / Math.max(1, visual.points.length)) * 0.3);
    ctx.fillStyle = C.primary;
    ctx.beginPath();
    ctx.arc(px(p.actual), py(p.predicted), r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  ctx.fillStyle = C.muted;
  ctx.font = font(fonts.small);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(fitOneLine(ctx, env.t(`${K}.actualAxis`, { name: visual.target }), box.w), box.x + box.w / 2, box.y + box.h + fonts.small * 0.4);
  ctx.save();
  ctx.translate(box.x - fonts.small * 0.6, box.y + box.h / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textBaseline = 'bottom';
  ctx.fillText(fitOneLine(ctx, env.t(`${K}.predictedAxis`), box.h), 0, 0);
  ctx.restore();
  ctx.textAlign = 'left';
};

/** Bước 6: mẫu Kiểm tra (các giá trị của nó) bên trái / trên, kết quả của mô hình bên phải / dưới. */
export const paintPrediction: Painter<'prediction'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const isRow = rect.w > rect.h;
  const gap = fonts.body * 1.5;
  const left = isRow ? { ...rect, w: rect.w * 0.45 } : { ...rect, h: rect.h * 0.45 };
  const right = isRow ? { x: rect.x + left.w + gap, y: rect.y, w: rect.w - left.w - gap, h: rect.h } : { x: rect.x, y: rect.y + left.h + gap, w: rect.w, h: rect.h - left.h - gap };
  ctx.globalAlpha = ease(progress, 0, 0.12);
  ctx.fillStyle = C.surface;
  ctx.strokeStyle = C.rule;
  ctx.lineWidth = 2;
  ctx.fillRect(left.x, left.y, left.w, left.h);
  ctx.strokeRect(left.x, left.y, left.w, left.h);
  const pad = fonts.small;
  ctx.fillStyle = C.ink;
  ctx.font = font(fonts.small, 700);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  if (visual.figure) {
    // Mẫu vẽ được (âm thanh, tư thế): chú thích ở trên, hình chiếm phần còn lại của thẻ.
    ctx.fillText(fitOneLine(ctx, visual.caption, left.w - pad * 2), left.x + pad, left.y + pad);
    const figureTop = left.y + pad * 2.6;
    drawFigure(ctx, visual.figure, { x: left.x + pad, y: figureTop, w: left.w - pad * 2, h: Math.max(0, left.y + left.h - pad - figureTop) }, C.primary, 1);
  } else if (visual.fields.length === 0) {
    // Không có trường nào (câu văn): cả câu là mẫu, viết to và xuống dòng trong thẻ.
    let size = fonts.title;
    let lines: string[] = [];
    for (; size > fonts.small; size -= 2) {
      ctx.font = font(size, 600);
      lines = wrapToWidth(ctx, `“${visual.caption}”`, left.w - pad * 2);
      if (lines.length * size * 1.3 <= left.h - pad * 2) break;
    }
    drawLines(ctx, lines, left.x + pad, left.y + Math.max(pad, (left.h - lines.length * size * 1.3) / 2), size * 1.3);
  } else {
    ctx.fillText(fitOneLine(ctx, visual.caption, left.w - pad * 2), left.x + pad, left.y + pad);
  }
  const top = left.y + pad * 2.8;
  const rowH = Math.min((left.y + left.h - pad - top) / Math.max(1, visual.fields.length), fonts.body * 1.8);
  const size = Math.max(10, Math.min(fonts.small, rowH * 0.7));
  visual.fields.forEach((field, i) => {
    const y = top + i * rowH;
    ctx.font = font(size);
    ctx.fillStyle = C.muted;
    ctx.textAlign = 'left';
    ctx.fillText(fitOneLine(ctx, field.label, left.w * 0.55 - pad), left.x + pad, y);
    ctx.font = font(size, 700);
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'right';
    ctx.fillText(fitOneLine(ctx, field.value, left.w * 0.45 - pad * 2), left.x + left.w - pad, y);
  });
  ctx.textAlign = 'left';
  const reveal = ease(progress, 0.2, 0.35);
  const { result } = visual;
  if (result.task === 'classification') {
    const predicted = result.probabilities.reduce((best, p, i) => (p > (result.probabilities[best] ?? -Infinity) ? i : best), 0);
    drawProbGroup(ctx, env, right, env.t(`${K}.actualLabel`, { name: result.classNames[result.actual] ?? '' }), result.probabilities, predicted, Number.NaN, result.classNames, reveal);
    return;
  }
  ctx.globalAlpha = reveal;
  const rows = [
    { label: env.t(`${K}.predicted`), value: shortNumber(env, result.predicted), color: C.primary },
    { label: env.t(`${K}.actualValue`), value: shortNumber(env, result.actual), color: C.accent },
  ];
  const big = Math.round(Math.min(fonts.hero * 0.7, right.h / 4.5));
  rows.forEach((row, i) => {
    const y = right.y + right.h / 2 - big * 1.6 + i * big * 1.9;
    ctx.font = font(fonts.small);
    ctx.fillStyle = C.muted;
    ctx.textBaseline = 'top';
    ctx.fillText(fitOneLine(ctx, `${row.label} · ${result.target}`, right.w), right.x, y);
    ctx.font = font(big, 700);
    ctx.fillStyle = row.color;
    ctx.fillText(row.value, right.x, y + fonts.small * 1.3);
  });
  ctx.globalAlpha = 1;
};

