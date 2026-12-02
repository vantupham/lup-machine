import { MOBILENET_SUMMARY } from '@/core/ml/network-summary';
import { FUNNEL_HEIGHT, funnelLayout, INPUT_BOX } from '@/features/studio/image/lab/network-funnel';
import { ease, fitOneLine, font } from './canvas-text';
import { classColor, VIDEO_COLORS as C } from './palette';
import { formatNumber, formatPercent, imageSource, type Painter } from './paint-env';

const K = 'lecture.canvas';
const FUNNEL = funnelLayout(MOBILENET_SUMMARY.blocks);

/** Phễu MobileNetV2 lấy đúng toạ độ của sơ đồ ở bước 4, thu phóng cho vừa khung. */
export const paintNetwork: Painter<'network'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const labelH = fonts.small * 3;
  const scale = Math.min(rect.w / FUNNEL.width, (rect.h - labelH) / FUNNEL_HEIGHT);
  const ox = rect.x + (rect.w - FUNNEL.width * scale) / 2;
  const oy = rect.y;
  const X = (x: number) => ox + x * scale;
  const Y = (y: number) => oy + y * scale;

  ctx.fillStyle = C.surface;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2;
  const inputY = FUNNEL.centerY - INPUT_BOX.size / 2;
  ctx.strokeRect(X(INPUT_BOX.x), Y(inputY), INPUT_BOX.size * scale, INPUT_BOX.size * scale);

  const slabs = FUNNEL.stages.flatMap((s) => s.slabs);
  const input = imageSource(env, visual.inputImageId);
  if (input) ctx.drawImage(input, X(INPUT_BOX.x), Y(inputY), INPUT_BOX.size * scale, INPUT_BOX.size * scale);

  const polygon = (points: readonly (readonly [number, number])[], color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(X(x), Y(y)) : ctx.lineTo(X(x), Y(y))));
    ctx.closePath();
    ctx.fill();
  };
  slabs.forEach((slab, i) => {
    if (ease(progress, 0.02 + (i / slabs.length) * 0.25, 0.03 + (i / slabs.length) * 0.25) <= 0) return;
    const { x, y, w, h, depth: d } = slab;
    // Mặt trên và mặt bên là hình bình hành nối liền mặt trước (khối hộp phối cảnh).
    polygon([[x, y], [x + d, y - d], [x + w + d, y - d], [x + w, y]], C.rule);
    polygon([[x + w, y], [x + w + d, y - d], [x + w + d, y + h - d], [x + w, y + h]], '#8b93a1');
    ctx.fillStyle = C.muted;
    ctx.fillRect(X(x), Y(y), w * scale, h * scale);
  });

  const classYs = FUNNEL.classY(visual.classNames.length);
  const learn = ease(progress, 0.3, 0.5);
  ctx.strokeStyle = C.primary;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = learn;
  for (const cy of classYs) {
    for (let k = -3; k <= 3; k++) {
      ctx.beginPath();
      ctx.moveTo(X(FUNNEL.pool.x), Y(FUNNEL.centerY + k * 12));
      ctx.lineTo(X(FUNNEL.output.x), Y(cy));
      ctx.stroke();
    }
  }
  ctx.font = font(fonts.small, 600);
  ctx.textBaseline = 'middle';
  classYs.forEach((cy, i) => {
    ctx.fillStyle = classColor(i);
    ctx.beginPath();
    ctx.arc(X(FUNNEL.output.x), Y(cy), 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(fitOneLine(ctx, visual.classNames[i] ?? '', rect.x + rect.w - X(FUNNEL.output.x) - 16), X(FUNNEL.output.x) + 14, Y(cy));
  });
  ctx.globalAlpha = 1;

  ctx.fillStyle = C.ink;
  ctx.font = font(fonts.small);
  ctx.textBaseline = 'top';
  const labelY = Y(FUNNEL_HEIGHT) + fonts.small * 0.4;
  ctx.textAlign = 'center';
  ctx.fillText(env.t(`${K}.frozen`, { layers: formatNumber(env, visual.totalLayers) }), X((FUNNEL.frozen.x0 + FUNNEL.frozen.x1) / 2), labelY);
  ctx.fillStyle = C.primary;
  ctx.globalAlpha = learn;
  ctx.fillText(env.t(`${K}.learns`, { params: formatNumber(env, visual.denseParams) }), X((FUNNEL.pool.x + FUNNEL.output.x) / 2), labelY + fonts.small * 1.4);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
};

/** Khung trục cho biểu đồ: trả về hàm đổi (tỉ lệ x 0–1, giá trị y 0–1) sang toạ độ điểm ảnh. */
function plotArea(rect: { x: number; y: number; w: number; h: number }, pad: number) {
  const area = { x: rect.x + pad * 3, y: rect.y + pad, w: rect.w - pad * 4, h: rect.h - pad * 3.2 };
  return { area, px: (fx: number) => area.x + fx * area.w, py: (fy: number) => area.y + (1 - fy) * area.h };
}

interface Series {
  readonly label: string;
  readonly color: string;
  readonly value: (i: number) => number | null;
}

/** Một biểu đồ đường theo epoch: tiêu đề, lưới 3 mức, các đường hiện dần, nhãn giá trị cuối. */
function drawLineChart(
  ctx: CanvasRenderingContext2D,
  rect: { x: number; y: number; w: number; h: number },
  chart: { readonly title: string; readonly series: readonly Series[]; readonly count: number; readonly yMax: number; readonly tick: (v: number) => string; readonly xLabel: string },
  progress: number,
  env: Parameters<Painter<'training'>>[4],
): void {
  const { fonts } = env.layout;
  const titleH = fonts.small * 1.6;
  ctx.fillStyle = C.ink;
  ctx.font = font(fonts.small, 700);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(chart.title, rect.x, rect.y);
  const { area, px, py } = plotArea({ ...rect, y: rect.y + titleH, h: rect.h - titleH }, fonts.small * 1.2);
  ctx.strokeStyle = C.rule;
  ctx.lineWidth = 1;
  ctx.fillStyle = C.muted;
  ctx.font = font(fonts.small);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  for (const f of [0, 0.5, 1]) {
    ctx.beginPath();
    ctx.moveTo(area.x, py(f));
    ctx.lineTo(area.x + area.w, py(f));
    ctx.stroke();
    ctx.fillText(chart.tick(f * chart.yMax), area.x - 8, py(f));
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(chart.xLabel, area.x + area.w / 2, area.y + area.h + fonts.small * 0.5);
  const shown = Math.max(1, Math.round(chart.count * ease(progress, 0.03, 0.5)));
  const denom = Math.max(1, chart.count - 1);
  chart.series.forEach((s, si) => {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < shown; i++) {
      const v = s.value(i);
      if (v === null || !Number.isFinite(v)) continue;
      const y = py(Math.min(1, Math.max(0, v / chart.yMax)));
      if (started) ctx.lineTo(px(i / denom), y);
      else ctx.moveTo(px(i / denom), y);
      started = true;
    }
    ctx.stroke();
    const last = s.value(shown - 1);
    if (last === null || !Number.isFinite(last)) return;
    ctx.fillStyle = s.color;
    ctx.font = font(fonts.small, 700);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(`${s.label} ${chart.tick(last)}`, area.x + area.w, area.y + fonts.small * 1.3 * si);
  });
  ctx.textAlign = 'left';
}

/** Huấn luyện: độ chính xác và sai số theo epoch, cạnh nhau (khổ ngang) hoặc chồng nhau (khổ dọc). */
export const paintTraining: Painter<'training'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const metrics = visual.metrics;
  const isRow = rect.w > rect.h;
  const gap = fonts.body;
  const first = isRow ? { ...rect, w: (rect.w - gap) / 2 } : { ...rect, h: (rect.h - gap) / 2 };
  const second = isRow ? { ...first, x: rect.x + first.w + gap } : { ...first, y: rect.y + first.h + gap };
  const xLabel = env.t(`${K}.epochs`, { count: visual.epochs });
  const train = env.t(`${K}.train`);
  const test = env.t(`${K}.test`);
  drawLineChart(
    ctx,
    first,
    {
      title: env.t(`${K}.accuracyTitle`),
      count: metrics.length,
      yMax: 1,
      tick: (v) => formatPercent(env, v, 0),
      xLabel,
      series: [
        { label: train, color: C.primary, value: (i) => metrics[i]?.trainAccuracy ?? null },
        { label: test, color: C.warning, value: (i) => metrics[i]?.testAccuracy ?? null },
      ],
    },
    progress,
    env,
  );
  const lossMax = Math.max(1e-9, ...metrics.flatMap((m) => [m.trainLoss, m.testLoss ?? 0]).filter(Number.isFinite));
  drawLineChart(
    ctx,
    second,
    {
      title: env.t(`${K}.lossTitle`),
      count: metrics.length,
      yMax: lossMax,
      tick: (v) => formatNumber(env, Number(v.toFixed(2)), 2),
      xLabel,
      series: [
        { label: train, color: C.primary, value: (i) => metrics[i]?.trainLoss ?? null },
        { label: test, color: C.warning, value: (i) => metrics[i]?.testLoss ?? null },
      ],
    },
    progress,
    env,
  );
};

/** Ma trận nhầm lẫn trong một vùng: hàng là lớp thật, cột là lớp máy đoán. */
function drawMatrix(ctx: CanvasRenderingContext2D, visual: Parameters<Painter<'evaluation'>>[1], rect: { x: number; y: number; w: number; h: number }, progress: number, env: Parameters<Painter<'evaluation'>>[4]): void {
  const { fonts } = env.layout;
  const n = Math.max(1, visual.classNames.length);
  ctx.font = font(fonts.small, 600);
  const labelW = Math.min(rect.w * 0.3, Math.max(0, ...visual.classNames.map((c) => ctx.measureText(c).width)) + 12);
  const headerH = fonts.small * 2.6;
  const cell = Math.min((rect.w - labelW) / n, (rect.h - headerH) / n);
  const gx = rect.x + labelW + (rect.w - labelW - cell * n) / 2;
  const gy = rect.y + headerH;
  const maxCount = Math.max(1, ...visual.matrix.flat());

  ctx.fillStyle = C.muted;
  ctx.font = font(fonts.small);
  ctx.textBaseline = 'top';
  ctx.textAlign = 'center';
  ctx.fillText(env.t(`${K}.predicted`), gx + (cell * n) / 2, rect.y);
  visual.classNames.forEach((name, j) => {
    ctx.fillStyle = classColor(j);
    ctx.font = font(fonts.small, 600);
    ctx.fillText(fitOneLine(ctx, name, cell - 6), gx + j * cell + cell / 2, rect.y + fonts.small * 1.3);
  });
  visual.matrix.forEach((row, i) => {
    ctx.globalAlpha = 1;
    ctx.font = font(fonts.small, 600);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = classColor(i);
    ctx.fillText(fitOneLine(ctx, visual.classNames[i] ?? '', labelW - 12), gx - 10, gy + i * cell + cell / 2);
    row.forEach((count, j) => {
      const reveal = ease(progress, 0.02 + ((i * n + j) / (n * n)) * 0.2, 0.06 + ((i * n + j) / (n * n)) * 0.2);
      const x = gx + j * cell;
      const y = gy + i * cell;
      ctx.globalAlpha = reveal * (count === 0 ? 0.08 : 0.15 + (0.75 * count) / maxCount);
      ctx.fillStyle = i === j ? C.accent : C.danger;
      ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      ctx.globalAlpha = reveal;
      ctx.fillStyle = C.ink;
      ctx.textAlign = 'center';
      ctx.font = font(Math.round(Math.min(cell * 0.38, fonts.title)), 700);
      ctx.fillText(formatNumber(env, count), x + cell / 2, y + cell / 2);
      ctx.font = font(fonts.small, 600);
    });
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

/** Thanh "nhận ra đúng" của từng lớp: tỉ lệ ảnh Kiểm tra của lớp được máy đoán đúng (từ ma trận). */
function drawRecall(ctx: CanvasRenderingContext2D, visual: Parameters<Painter<'evaluation'>>[1], rect: { x: number; y: number; w: number; h: number }, progress: number, env: Parameters<Painter<'evaluation'>>[4]): void {
  const { fonts } = env.layout;
  ctx.fillStyle = C.ink;
  ctx.font = font(fonts.small, 700);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(env.t(`${K}.recallTitle`), rect.x, rect.y);
  const top = rect.y + fonts.small * 2;
  const n = Math.max(1, visual.classNames.length);
  const rowH = Math.min((rect.h - fonts.small * 2) / n, fonts.body * 2.6);
  const valueW = fonts.small * 4;
  visual.matrix.forEach((row, i) => {
    const support = row.reduce((sum, v) => sum + v, 0);
    if (support === 0) return;
    const recall = (row[i] ?? 0) / support;
    const y = top + i * rowH;
    ctx.globalAlpha = ease(progress, 0.25 + i * 0.05, 0.4 + i * 0.05);
    ctx.fillStyle = classColor(i);
    ctx.font = font(fonts.small, 600);
    ctx.textBaseline = 'top';
    ctx.fillText(fitOneLine(ctx, visual.classNames[i] ?? '', rect.w), rect.x, y);
    const barY = y + fonts.small * 1.3;
    const barH = Math.max(6, rowH - fonts.small * 1.8);
    ctx.fillStyle = C.rule;
    ctx.fillRect(rect.x, barY, rect.w - valueW, barH);
    ctx.fillStyle = classColor(i);
    ctx.fillRect(rect.x, barY, (rect.w - valueW) * recall, barH);
    ctx.fillStyle = C.ink;
    ctx.font = font(fonts.small, 700);
    ctx.textBaseline = 'middle';
    ctx.fillText(formatPercent(env, recall, 0), rect.x + rect.w - valueW + fonts.small * 0.4, barY + barH / 2);
  });
  ctx.globalAlpha = 1;
}

/** Đánh giá: ma trận nhầm lẫn và thanh nhận ra đúng từng lớp. */
export const paintEvaluation: Painter<'evaluation'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const isRow = rect.w > rect.h;
  const gap = fonts.body;
  const matrixRect = isRow ? { ...rect, w: rect.w * 0.6 } : { ...rect, h: rect.h * 0.6 };
  const recallRect = isRow
    ? { x: rect.x + matrixRect.w + gap, y: rect.y, w: rect.w - matrixRect.w - gap, h: rect.h }
    : { x: rect.x, y: rect.y + matrixRect.h + gap, w: rect.w, h: rect.h - matrixRect.h - gap };
  drawMatrix(ctx, visual, matrixRect, progress, env);
  drawRecall(ctx, visual, recallRect, progress, env);
};

export const paintExperiments: Painter<'experiments'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const { area, py } = plotArea(rect, fonts.small * 1.2);
  const runs = visual.runs;
  const slot = area.w / Math.max(1, runs.length);
  const best = Math.max(...runs.map((r) => r.testAccuracy ?? -1));
  ctx.font = font(fonts.small, 600);
  ctx.textAlign = 'center';
  runs.forEach((run, i) => {
    const grow = ease(progress, 0.03 + i * 0.05, 0.2 + i * 0.05);
    const x = area.x + i * slot + slot * 0.2;
    const w = slot * 0.6;
    const value = run.testAccuracy ?? 0;
    const top = py(value * grow);
    ctx.fillStyle = run.testAccuracy === best ? C.accent : C.muted;
    ctx.fillRect(x, top, w, py(0) - top);
    ctx.fillStyle = C.ink;
    ctx.textBaseline = 'bottom';
    if (run.testAccuracy !== null) ctx.fillText(formatPercent(env, run.testAccuracy), x + w / 2, top - 6);
    ctx.textBaseline = 'top';
    ctx.fillText(env.t(`${K}.run`, { n: run.number }), x + w / 2, py(0) + 8);
  });
  ctx.textAlign = 'left';
};
