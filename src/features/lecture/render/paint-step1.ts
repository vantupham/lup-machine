import { ease, fitOneLine, font, wrapToWidth, drawLines } from './canvas-text';
import { VIDEO_COLORS as C } from './palette';
import { formatNumber, imageSource, type Painter } from './paint-env';
import { CREDITS_PER_PAGE, creditPages } from '../lecture-script';

const K = 'lecture.canvas';

/** Chữ đen hay trắng trên một ô màu (theo độ sáng cảm nhận). */
function inkOn(r: number, g: number, b: number): string {
  return 0.299 * r + 0.587 * g + 0.114 * b > 140 ? C.ink : '#ffffff';
}

/**
 * Bước 1 "Ảnh là một bảng số": ảnh thật bên trái (khung đỏ đánh dấu ô giữa ảnh),
 * bên phải là ô đó phóng to, mỗi điểm hiện đúng ba số đỏ / lục / lam đọc từ ảnh.
 */
export const paintPixels: Painter<'pixels'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const isRow = rect.w > rect.h;
  const captionH = fonts.small * 2.2;
  const area = { ...rect, h: rect.h - captionH };
  const size = isRow ? Math.min(area.h * 0.92, area.w * 0.4) : Math.min(area.w * 0.86, (area.h - fonts.body) / 2);
  const gap = isRow ? area.w - size * 2 : area.h - size * 2;
  const img = isRow ? { x: area.x + gap / 3, y: area.y + (area.h - size) / 2 } : { x: area.x + (area.w - size) / 2, y: area.y };
  const grid = isRow ? { x: img.x + size + gap / 3, y: img.y } : { x: img.x, y: img.y + size + gap };

  const source = imageSource(env, visual.imageId);
  ctx.globalAlpha = ease(progress, 0, 0.12);
  if (source) ctx.drawImage(source, img.x, img.y, size, size);
  else {
    ctx.fillStyle = C.rule;
    ctx.fillRect(img.x, img.y, size, size);
  }
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(img.x, img.y, size, size);

  // Ô giữa ảnh: phóng to ít nhất 12 điểm vẽ để còn nhìn thấy.
  const scale = size / visual.side;
  const mark = Math.max(12, visual.patch.size * scale);
  const mx = img.x + (visual.patch.x + visual.patch.size / 2) * scale - mark / 2;
  const my = img.y + (visual.patch.y + visual.patch.size / 2) * scale - mark / 2;
  const zoom = ease(progress, 0.08, 0.25);
  ctx.globalAlpha = zoom;
  ctx.strokeStyle = C.danger;
  ctx.lineWidth = 3;
  ctx.strokeRect(mx, my, mark, mark);
  ctx.lineWidth = 1.5;
  // Hai đường nối ô đánh dấu với ô phóng to (sang phải ở khổ ngang, xuống dưới ở khổ dọc).
  const links: readonly (readonly [number, number, number, number])[] = isRow
    ? [
        [mx + mark, my, grid.x, grid.y],
        [mx + mark, my + mark, grid.x, grid.y + size],
      ]
    : [
        [mx, my + mark, grid.x, grid.y],
        [mx + mark, my + mark, grid.x + size, grid.y],
      ];
  ctx.beginPath();
  for (const [ax, ay, bx, by] of links) {
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
  }
  ctx.stroke();

  const asset = visual.imageId ? env.images.get(visual.imageId) : undefined;
  const n = visual.patch.size;
  const cell = size / n;
  const numberFont = Math.max(10, Math.round(cell * 0.2));
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      ctx.globalAlpha = ease(progress, 0.15 + ((row * n + col) / (n * n)) * 0.2, 0.2 + ((row * n + col) / (n * n)) * 0.2);
      const x = grid.x + col * cell;
      const y = grid.y + row * cell;
      if (!asset?.rgba) {
        ctx.fillStyle = C.rule;
        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        continue;
      }
      const px = Math.min(asset.size - 1, Math.round(((visual.patch.x + col) / visual.side) * asset.size));
      const py = Math.min(asset.size - 1, Math.round(((visual.patch.y + row) / visual.side) * asset.size));
      const at = (py * asset.size + px) * 4;
      const [r, g, b] = [asset.rgba[at] ?? 0, asset.rgba[at + 1] ?? 0, asset.rgba[at + 2] ?? 0];
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      ctx.fillStyle = inkOn(r, g, b);
      ctx.font = font(numberFont, 600);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      [r, g, b].forEach((v, k) => ctx.fillText(String(v), x + cell / 2, y + cell / 2 + (k - 1) * numberFont * 1.15));
    }
  }
  ctx.globalAlpha = ease(progress, 0.3, 0.45);
  ctx.fillStyle = C.ink;
  ctx.font = font(fonts.small, 600);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const caption = env.t(`${K}.pixelCaption`, { side: formatNumber(env, visual.side), numbers: formatNumber(env, visual.side * visual.side * 3) });
  ctx.fillText(fitOneLine(ctx, caption, rect.w), rect.x + rect.w / 2, rect.y + rect.h - captionH / 2);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
};

/**
 * Cảnh ghi công: tác giả, giấy phép và nguồn của từng ảnh có giấy phép đã dùng (yêu cầu của CC BY).
 * Nhiều tác giả thì lật trang theo tiến độ cảnh, mỗi trang CREDITS_PER_PAGE tác giả.
 */
export const paintCredits: Painter<'credits'> = (ctx, visual, rect, progress, env) => {
  const { fonts } = env.layout;
  const pages = creditPages(visual.credits.length);
  const page = Math.min(pages - 1, Math.floor(progress * pages));
  const shown = visual.credits.slice(page * CREDITS_PER_PAGE, (page + 1) * CREDITS_PER_PAGE);
  ctx.globalAlpha = ease(progress * pages - page, 0, 0.15);
  ctx.fillStyle = C.ink;
  ctx.font = font(fonts.body, 600);
  ctx.textAlign = 'left';
  const leadText = env.t(visual.hasVoice ? `${K}.creditsLeadVoice` : `${K}.creditsLead`);
  const lead = wrapToWidth(ctx, pages > 1 ? `${leadText} (${page + 1}/${pages})` : leadText, rect.w);
  const top = drawLines(ctx, lead, rect.x, rect.y, fonts.body * 1.3) + fonts.small;
  // Ít tác giả thì chữ to và đặt giữa phần còn lại; nhiều tác giả thì thu nhỏ chữ cho vừa chỗ.
  const room = rect.y + rect.h - top;
  let size = fonts.body;
  while (size > 11 && shown.length * size * 2.7 > room) size--;
  const start = top + Math.max(0, (room - shown.length * size * 2.7) / 2);
  shown.forEach((credit, i) => {
    const y = start + i * size * 2.7;
    ctx.fillStyle = C.ink;
    ctx.font = font(size, 700);
    ctx.textBaseline = 'top';
    ctx.fillText(fitOneLine(ctx, `${credit.author} · ${credit.license}`, rect.w), rect.x, y);
    ctx.fillStyle = C.muted;
    ctx.font = font(Math.round(size * 0.85));
    ctx.fillText(fitOneLine(ctx, credit.source, rect.w), rect.x, y + size * 1.25);
  });
  ctx.globalAlpha = 1;
};
