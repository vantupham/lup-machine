import { DISPLAY, drawLines, ease, fitOneLine, font, wrapToWidth } from './canvas-text';
import { classColor, VIDEO_COLORS as C } from './palette';
import { formatNumber, formatPercent, imageSource, type Painter } from './paint-env';
import type { FrameLayout, Rect } from './frame-layout';
import { drawQr, qrDrawSize } from './qr';
import { KARAOKE_SAFE_ZONE } from './karaoke';
import { absoluteUrl, SOCIAL_HANDLE } from '@/app/seo/site';

const K = 'lecture.canvas';

/** Hàng chấm màu + tên lớp, căn giữa quanh `cx`; xuống dòng khi quá rộng. */
function drawClassChips(ctx: CanvasRenderingContext2D, names: readonly string[], cx: number, y: number, maxWidth: number, size: number): number {
  ctx.font = font(size, 600);
  const gap = size * 1.2;
  const dot = size * 0.45;
  const items = names.map((name, i) => ({ name: fitOneLine(ctx, name, maxWidth * 0.6), color: classColor(i) }));
  const rows: (typeof items)[] = [[]];
  let rowWidth = 0;
  for (const item of items) {
    const w = dot * 2 + size * 0.4 + ctx.measureText(item.name).width;
    if (rowWidth > 0 && rowWidth + gap + w > maxWidth) {
      rows.push([]);
      rowWidth = 0;
    }
    rows.at(-1)!.push(item);
    rowWidth += (rowWidth > 0 ? gap : 0) + w;
  }
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  rows.forEach((row, r) => {
    const widths = row.map((item) => dot * 2 + size * 0.4 + ctx.measureText(item.name).width);
    let x = cx - (widths.reduce((s, w) => s + w, 0) + gap * (row.length - 1)) / 2;
    const rowY = y + r * size * 1.8;
    row.forEach((item, i) => {
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(x + dot, rowY, dot, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.fillText(item.name, x + dot * 2 + size * 0.4, rowY);
      x += (widths[i] ?? 0) + gap;
    });
  });
  return y + rows.length * size * 1.8;
}

/**
 * Hàng ảnh thật của dự án ở cảnh mở đầu: mỗi ảnh nghiêng nhẹ một chiều, viền trắng, lần lượt "bật" lên.
 * Không có ảnh (chưa tải / lỗi làm mờ mặt) thì bỏ qua, không vẽ ô trống.
 */
function drawTitleCollage(ctx: CanvasRenderingContext2D, ids: readonly string[], area: Rect, progress: number, env: Parameters<Painter<'title'>>[4]): void {
  const images = ids.map((id) => imageSource(env, id)).filter((img): img is CanvasImageSource => img !== null);
  if (images.length === 0 || area.h <= 0) return;
  const gap = area.w * 0.04;
  const size = Math.min(area.h * 0.9, (area.w * 0.9 - gap * (images.length - 1)) / images.length);
  if (size <= 0) return;
  const startX = area.x + (area.w - (size * images.length + gap * (images.length - 1))) / 2;
  const cy = area.y + area.h / 2;
  images.forEach((img, i) => {
    const pop = ease(progress, 0.12 + i * 0.05, 0.25 + i * 0.05);
    if (pop <= 0) return;
    ctx.save();
    ctx.translate(startX + i * (size + gap) + size / 2, cy);
    ctx.rotate(((i % 2 === 0 ? -1 : 1) * 3 * Math.PI) / 180);
    ctx.scale(0.8 + 0.2 * pop, 0.8 + 0.2 * pop);
    ctx.globalAlpha = pop;
    const border = Math.max(3, size * 0.04);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-size / 2 - border, -size / 2 - border, size + 2 * border, size + 2 * border);
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
  });
}

export const paintTitle: Painter<'title'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  ctx.globalAlpha = ease(progress, 0, 0.15);
  ctx.textAlign = 'center';
  ctx.fillStyle = C.ink;
  ctx.font = font(Math.round(fonts.hero * 0.55), 700, DISPLAY);
  const lines = wrapToWidth(ctx, visual.projectName, rect.w * 0.9);
  const lineH = fonts.hero * 0.7;
  const top = rect.y + rect.h * 0.3 - (lines.length * lineH) / 2;
  const below = drawLines(ctx, lines, rect.x + rect.w / 2, top, lineH);
  ctx.globalAlpha = ease(progress, 0.05, 0.25);
  const chipsBottom = drawClassChips(ctx, visual.classNames, rect.x + rect.w / 2, below + fonts.body * 1.5, rect.w * 0.9, fonts.body);
  drawTitleCollage(ctx, visual.imageIds ?? [], { x: rect.x, y: chipsBottom + fonts.body, w: rect.w, h: rect.y + rect.h - fonts.small * 2.5 - chipsBottom - fonts.body }, progress, env);
  // Dòng thương hiệu hiện cùng lúc với các lớp (như trước khi có hàng ảnh).
  ctx.globalAlpha = ease(progress, 0.05, 0.25);
  ctx.textAlign = 'center';
  ctx.fillStyle = C.muted;
  ctx.font = font(fonts.small);
  ctx.textBaseline = 'bottom';
  ctx.fillText(env.t(`${K}.brand`), rect.x + rect.w / 2, rect.y + rect.h);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
};

interface DataRow {
  readonly thumbs: { readonly x: number; readonly y: number; readonly size: number };
  readonly name: { readonly x: number; readonly y: number; readonly w: number };
  readonly bar: { readonly x: number; readonly y: number; readonly h: number; readonly max: number };
}

/** Khổ ngang: ảnh | tên | thanh trên một hàng. Khổ dọc: ảnh ở trên, tên rồi thanh ở dưới. */
function dataRows(ctx: CanvasRenderingContext2D, names: readonly string[], rect: Rect, fonts: FrameLayout['fonts'], hasThumbs: boolean): DataRow[] {
  const legendH = fonts.small * 2.4;
  const rowH = Math.min((rect.h - legendH) / Math.max(1, names.length), fonts.body * (rect.w > rect.h ? 4.5 : 9));
  const valueW = fonts.body * 4;
  if (rect.w > rect.h) {
    const size = hasThumbs ? rowH * 0.8 : 0;
    const thumbsW = hasThumbs ? size * 3 + 12 + 12 : 0;
    ctx.font = font(fonts.body, 600);
    const nameW = Math.min(rect.w * 0.28, Math.max(0, ...names.map((n) => ctx.measureText(n).width)) + 16);
    const barX = rect.x + thumbsW + nameW;
    return names.map((_, i) => {
      const y = rect.y + i * rowH;
      return {
        thumbs: { x: rect.x, y: y + (rowH - size) / 2, size },
        name: { x: rect.x + thumbsW, y: y + rowH / 2, w: nameW - 8 },
        bar: { x: barX, y: y + rowH * 0.29, h: rowH * 0.42, max: rect.x + rect.w - barX - valueW },
      };
    });
  }
  const size = hasThumbs ? Math.min(rowH * 0.5, (rect.w - 12) / 3) : 0;
  return names.map((_, i) => {
    const y = rect.y + i * rowH;
    const nameY = y + size + fonts.body * 0.9;
    return {
      thumbs: { x: rect.x, y, size },
      name: { x: rect.x, y: nameY, w: rect.w },
      bar: { x: rect.x, y: nameY + fonts.body * 0.8, h: fonts.body * 1.1, max: rect.w - valueW },
    };
  });
}

export const paintData: Painter<'data'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const hasThumbs = visual.thumbs.some((ids) => ids.some((id) => imageSource(env, id)));
  const rows = dataRows(ctx, visual.classes.map((c) => c.name), rect, fonts, hasThumbs);
  const maxTotal = Math.max(1, ...visual.classes.map((c) => c.train + c.test));
  visual.classes.forEach((c, i) => {
    const row = rows[i]!;
    const grow = ease(progress, 0.03 + i * 0.05, 0.2 + i * 0.05);
    (visual.thumbs[i] ?? []).forEach((id, k) => {
      const img = imageSource(env, id);
      if (img) ctx.drawImage(img, row.thumbs.x + k * (row.thumbs.size + 6), row.thumbs.y, row.thumbs.size, row.thumbs.size);
    });
    ctx.fillStyle = classColor(i);
    ctx.font = font(fonts.body, 600);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(fitOneLine(ctx, c.name, row.name.w), row.name.x, row.name.y);
    const trainW = (row.bar.max * c.train * grow) / maxTotal;
    const testW = (row.bar.max * c.test * grow) / maxTotal;
    ctx.fillRect(row.bar.x, row.bar.y, trainW, row.bar.h);
    ctx.globalAlpha = 0.35;
    ctx.fillRect(row.bar.x + trainW, row.bar.y, testW, row.bar.h);
    ctx.globalAlpha = 1;
    ctx.fillStyle = C.ink;
    ctx.font = font(fonts.small, 600);
    ctx.fillText(`${formatNumber(env, c.train)} + ${formatNumber(env, c.test)}`, row.bar.x + trainW + testW + 10, row.bar.y + row.bar.h / 2);
  });

  ctx.font = font(fonts.small);
  ctx.textBaseline = 'middle';
  const lx = rows[0]?.bar.x ?? rect.x;
  const ly = rect.y + rect.h - fonts.small;
  ctx.fillStyle = C.ink;
  ctx.fillRect(lx, ly - fonts.small / 3, fonts.small, fonts.small * 0.66);
  ctx.fillText(env.t(`${K}.train`), lx + fonts.small * 1.4, ly);
  const testX = lx + fonts.small * 2 + ctx.measureText(env.t(`${K}.train`)).width + fonts.small * 1.5;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(testX, ly - fonts.small / 3, fonts.small, fonts.small * 0.66);
  ctx.globalAlpha = 1;
  ctx.fillText(env.t(`${K}.test`), testX + fonts.small * 1.4, ly);
};

export const paintLimits: Painter<'limits'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const box = Math.min(rect.w, rect.h) * 0.32;
  const cx = rect.x + rect.w / 2;
  ctx.globalAlpha = ease(progress, 0, 0.2);
  ctx.strokeStyle = C.warning;
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.strokeRect(cx - box / 2, rect.y, box, box);
  ctx.setLineDash([]);
  ctx.fillStyle = C.warning;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = font(Math.round(box * 0.5), 700);
  ctx.fillText('?', cx, rect.y + box / 2);
  ctx.font = font(fonts.small);
  ctx.fillStyle = C.ink;
  ctx.fillText(env.t(`${K}.unknownImage`), cx, rect.y + box + fonts.small * 1.2);
  ctx.globalAlpha = ease(progress, 0.1, 0.3);
  drawClassChips(ctx, visual.classNames, cx, rect.y + box + fonts.small * 3.5, rect.w * 0.9, fonts.body);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
};

type SummaryVisual = Parameters<Painter<'summary'>>[1];
type Fonts = FrameLayout['fonts'];

/** Thẻ tổng kết: nền sáng, vạch màu ở đầu, tiêu đề nhỏ; trả về vùng nội dung bên dưới tiêu đề. */
function drawSummaryCard(ctx: CanvasRenderingContext2D, card: Rect, heading: string, accent: string, fonts: Fonts): Rect {
  ctx.fillStyle = C.surface;
  ctx.strokeStyle = C.rule;
  ctx.lineWidth = 2;
  ctx.fillRect(card.x, card.y, card.w, card.h);
  ctx.strokeRect(card.x, card.y, card.w, card.h);
  ctx.fillStyle = accent;
  ctx.fillRect(card.x, card.y, card.w, Math.max(4, fonts.small * 0.25));
  ctx.font = font(fonts.small, 700);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const pad = fonts.small;
  ctx.fillText(fitOneLine(ctx, heading, card.w - pad * 2), card.x + pad, card.y + pad);
  const top = card.y + pad * 2.6;
  return { x: card.x + pad, y: top, w: card.w - pad * 2, h: card.y + card.h - pad - top };
}

/** Chữ nhiều dòng căn giữa trong vùng, cỡ chữ tự thu nhỏ cho vừa chiều cao. */
function drawCentered(ctx: CanvasRenderingContext2D, text: string, area: Rect, size: number, weight: 400 | 600 | 700, color: string, y?: number): number {
  let fontSize = size;
  let lines: string[] = [];
  for (; fontSize > 10; fontSize -= 2) {
    ctx.font = font(fontSize, weight);
    lines = wrapToWidth(ctx, text, area.w);
    if (lines.length * fontSize * 1.3 <= area.h) break;
  }
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  const lineH = fontSize * 1.3;
  const top = y ?? area.y + (area.h - lines.length * lineH) / 2;
  return drawLines(ctx, lines, area.x + area.w / 2, top, lineH);
}

function paintScore(ctx: CanvasRenderingContext2D, visual: SummaryVisual, area: Rect, env: Parameters<Painter<'summary'>>[4]): void {
  const { fonts } = env.layout;
  if (!visual.score) {
    drawCentered(ctx, env.t(`${K}.noScore`), area, fonts.body, 600, C.muted);
    return;
  }
  const big = Math.round(Math.min(fonts.hero * 0.9, area.w * 0.28, area.h * 0.45));
  ctx.font = font(big, 700);
  ctx.fillStyle = visual.score.split === 'test' ? C.primary : C.warning;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const top = area.y + Math.max(0, (area.h - big * 1.2 - fonts.small * 3) / 2);
  const isR2 = visual.score.metric === 'r2';
  ctx.fillText(isR2 ? `R² ${formatNumber(env, visual.score.accuracy, 2)}` : formatPercent(env, visual.score.accuracy), area.x + area.w / 2, top);
  const labelKey = visual.score.split === 'test' ? `${K}.summaryLabel` : `${K}.summaryTrainLabel`;
  const label = env.t(isR2 ? `${labelKey}R2` : labelKey);
  drawCentered(ctx, label, { ...area, y: top + big * 1.2, h: fonts.small * 3 }, fonts.small, 400, C.ink, top + big * 1.25);
}

function paintImprove(ctx: CanvasRenderingContext2D, visual: SummaryVisual, area: Rect, env: Parameters<Painter<'summary'>>[4]): void {
  const { fonts } = env.layout;
  if (!visual.confusion) {
    drawCentered(ctx, env.t(`${K}.harder`), area, fonts.body, 400, C.ink);
    return;
  }
  // Lớp thật → "hay bị đoán là" → lớp máy đoán: ba dòng giữa thẻ.
  const name = Math.round(Math.min(fonts.title, area.h * 0.22));
  const rowH = name * 1.5;
  const top = area.y + Math.max(0, (area.h - rowH * 2 - fonts.small * 2) / 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = font(name, 700);
  ctx.fillStyle = C.ink;
  ctx.fillText(fitOneLine(ctx, visual.confusion.actual, area.w), area.x + area.w / 2, top);
  ctx.font = font(fonts.small);
  ctx.fillStyle = C.danger;
  ctx.fillText(env.t(`${K}.confusedAs`), area.x + area.w / 2, top + rowH);
  ctx.font = font(name, 700);
  ctx.fillStyle = C.ink;
  ctx.fillText(fitOneLine(ctx, visual.confusion.predicted, area.w), area.x + area.w / 2, top + rowH + fonts.small * 2);
}

/** Tóm lại: ba thẻ (kết quả, cần cải thiện, câu hỏi) luôn có nội dung, kể cả khi chưa có ảnh Kiểm tra. */
export const paintSummary: Painter<'summary'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const isRow = rect.w > rect.h;
  const gap = fonts.body;
  const w = isRow ? (rect.w - gap * 2) / 3 : rect.w;
  const h = isRow ? rect.h : (rect.h - gap * 2) / 3;
  const cards = [
    { heading: `${K}.summaryResult`, accent: C.primary, paint: paintScore },
    { heading: `${K}.summaryImprove`, accent: C.danger, paint: paintImprove },
    { heading: `${K}.summaryQuestion`, accent: C.accent, paint: (c: CanvasRenderingContext2D, _v: SummaryVisual, area: Rect) => void drawCentered(c, env.t(`${K}.question`), area, fonts.body, 600, C.ink) },
  ];
  cards.forEach((card, i) => {
    ctx.globalAlpha = ease(progress, i * 0.08, 0.16 + i * 0.08);
    const box = { x: isRow ? rect.x + i * (w + gap) : rect.x, y: isRow ? rect.y : rect.y + i * (h + gap), w, h };
    const area = drawSummaryCard(ctx, box, env.t(card.heading), card.accent, fonts);
    card.paint(ctx, visual, area, env);
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
};

/** Cảnh kết: dòng chữ mời trải nghiệm LUP Machine giữa khung, kèm địa chỉ trang. */
/**
 * Bìa đầu video: nhãn "LUP Machine", tên dự án thật to, dòng giới thiệu, các lớp, hàng ảnh thật,
 * và dòng thương hiệu + link ở đáy. Hiện ngay từ khung đầu (cũng là ảnh xem trước của video).
 */
export const paintCover: Painter<'cover'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const cx = rect.x + rect.w / 2;
  const area = { x: rect.x + rect.w * 0.07, w: rect.w * 0.86 };
  // Nhãn thương hiệu ở trên.
  ctx.font = font(fonts.small, 700);
  const brand = env.t(`${K}.coverBrand`);
  const padX = fonts.small * 0.8;
  const pillW = ctx.measureText(brand).width + padX * 2;
  const pillH = fonts.small * 1.9;
  const top = rect.y + rect.h * 0.1;
  ctx.fillStyle = C.primary;
  ctx.beginPath();
  ctx.roundRect(cx - pillW / 2, top, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(brand, cx, top + pillH / 2);
  // Tên dự án thật to (tối đa 3 dòng, thu nhỏ nếu cần).
  let size = Math.round(fonts.hero * 0.75);
  let lines: string[] = [];
  for (; size > fonts.title; size--) {
    ctx.font = font(size, 700, DISPLAY);
    lines = wrapToWidth(ctx, visual.projectName, area.w);
    if (lines.length <= 3) break;
  }
  ctx.font = font(size, 700, DISPLAY);
  lines = lines.length > 0 ? lines.slice(0, 3) : wrapToWidth(ctx, visual.projectName, area.w).slice(0, 3);
  ctx.fillStyle = C.ink;
  ctx.textBaseline = 'top';
  const nameTop = top + pillH + fonts.body * 1.6;
  const afterName = drawLines(ctx, lines, cx, nameTop, size * 1.15);
  ctx.font = font(fonts.body, 600);
  ctx.fillStyle = C.muted;
  ctx.fillText(env.t(`${K}.coverTagline`), cx, afterName + fonts.body * 0.6);
  const chipsBottom = drawClassChips(ctx, visual.classNames, cx, afterName + fonts.body * 2.9, area.w, fonts.body);
  // Ảnh thật hiện sẵn (không chờ): bìa là khung đầu tiên người xem thấy.
  const footerTop = rect.y + rect.h * 0.86;
  drawTitleCollage(ctx, visual.imageIds, { x: rect.x, y: chipsBottom + fonts.body, w: rect.w, h: footerTop - chipsBottom - fonts.body * 2 }, Math.max(progress, 1), env);
  // Thương hiệu và link ở đáy.
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = font(fonts.body, 700);
  ctx.fillStyle = C.ink;
  // Khổ dọc hẹp: dòng thương hiệu xuống dòng (tối đa 2 dòng) thay vì bị cắt.
  const madeWith = wrapToWidth(ctx, env.t(`${K}.coverMadeWith`), area.w).slice(0, 2);
  const afterMadeWith = drawLines(ctx, madeWith, cx, footerTop - (madeWith.length - 1) * fonts.body * 1.3, fonts.body * 1.3);
  ctx.font = font(fonts.small, 600);
  ctx.fillStyle = C.primary;
  ctx.fillText(fitOneLine(ctx, `${env.t(`${K}.outroUrl`)} · ${SOCIAL_HANDLE}`, area.w), cx, afterMadeWith + fonts.small * 0.4);
  ctx.textAlign = 'left';
};

/** Mã QR ở cảnh cuối dẫn về trang chủ (đường link github.io dài, người xem video khó gõ lại). */
export const OUTRO_QR_URL = absoluteUrl('/');

/**
 * Bản ngắn: khối link + mã QR nằm giữa hai mốc này (tỉ lệ chiều cao): dưới thanh trên cùng của TikTok/Reels,
 * trên vùng phụ đề karaoke (tối đa 3 dòng).
 */
const CAPTION_SAFE_TOP = 0.1;
const CAPTION_SAFE_BOTTOM = KARAOKE_SAFE_ZONE.bottom - 0.24;

export const paintOutro: Painter<'outro'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  ctx.globalAlpha = ease(progress, 0, 0.3);
  const area = visual.captionSafe
    ? { x: rect.x + rect.w * 0.08, y: rect.y + rect.h * CAPTION_SAFE_TOP, w: rect.w * 0.84, h: rect.h * (CAPTION_SAFE_BOTTOM - CAPTION_SAFE_TOP) }
    : { x: rect.x + rect.w * 0.08, y: rect.y, w: rect.w * 0.84, h: rect.h };
  const cx = area.x + area.w / 2;
  ctx.font = font(Math.round(fonts.title * 1.4), 700, DISPLAY);
  // Bản ngắn: phụ đề đã đọc lời mời, không vẽ lại tiêu đề lớn.
  const lines = visual.captionSafe ? [] : wrapToWidth(ctx, env.t(`${K}.outro`), area.w);
  const lineH = fonts.title * 1.9;
  const qrSize = Math.min(area.w * 0.5, visual.captionSafe ? area.h * 0.6 : rect.h * 0.3);
  const blockH = lines.length * lineH + fonts.body * 2.6 + qrSize + fonts.body * 2.4;
  const top = area.y + Math.max(fonts.body * 2, (area.h - blockH) / 2);
  ctx.textAlign = 'center';
  if (lines.length > 0) {
    ctx.fillStyle = C.primary;
    ctx.fillRect(cx - fonts.title, top - fonts.body * 1.5, fonts.title * 2, Math.max(4, fonts.small * 0.3));
  }
  ctx.fillStyle = C.ink;
  const below = lines.length > 0 ? drawLines(ctx, lines, cx, top, lineH) : top - fonts.body;
  // Link đầy đủ: thu nhỏ chữ cho vừa bề ngang khung dọc, không cắt mất ký tự nào.
  const url = env.t(`${K}.outroUrl`);
  let urlSize = fonts.body;
  ctx.font = font(urlSize, 600);
  while (urlSize > 12 && ctx.measureText(url).width > area.w) ctx.font = font(--urlSize, 600);
  ctx.fillStyle = C.primary;
  ctx.textBaseline = 'top';
  ctx.fillText(url, cx, below + fonts.body);
  // Mã QR + lời mời quét + tài khoản mạng xã hội.
  const qrTop = below + fonts.body * 2.6;
  const side = qrDrawSize(OUTRO_QR_URL, qrSize);
  const drawn = drawQr(ctx, OUTRO_QR_URL, cx - side / 2, qrTop, qrSize, { dark: C.ink, light: '#ffffff' });
  ctx.font = font(fonts.small, 600);
  ctx.fillStyle = C.ink;
  ctx.fillText(fitOneLine(ctx, `${env.t(`${K}.outroScan`)} · ${SOCIAL_HANDLE}`, area.w), cx, qrTop + drawn + fonts.small * 0.6);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
};
