/** Vẽ một mẫu âm thanh (ảnh phổ rút gọn) hoặc tư thế (khung xương) từ chính các con số máy dùng. */
import type { Ctx } from './canvas-text';
import type { Rect } from './frame-layout';
import { VIDEO_COLORS as C } from './palette';
import { heat } from './paint-step3';
import type { SampleFigure } from '../lecture-script';

type Spectrogram = Extract<SampleFigure, { type: 'spectrogram' }>;
type Skeleton = Extract<SampleFigure, { type: 'skeleton' }>;

/** Ảnh phổ: ngang là thời gian (các đoạn), dọc là tần số (thấp ở dưới); sáng là to. */
function drawSpectrogram(ctx: Ctx, figure: Spectrogram, box: Rect, reveal: number): void {
  const { values, bands, segments } = figure;
  const finite = values.filter(Number.isFinite);
  const lo = finite.length > 0 ? Math.min(...finite) : 0;
  const hi = finite.length > 0 ? Math.max(...finite) : 1;
  const span = hi - lo || 1;
  const cw = box.w / Math.max(1, segments);
  const ch = box.h / Math.max(1, bands);
  const shownSegments = Math.ceil(segments * reveal);
  for (let s = 0; s < shownSegments; s++) {
    for (let m = 0; m < bands; m++) {
      // heat() làm sáng phần số nhỏ (căn bậc hai); với dB thì bình phương lại cho thang tuyến tính, tương phản rõ hơn.
      const x = ((values[s * bands + m] ?? lo) - lo) / span;
      ctx.fillStyle = heat(x * x);
      ctx.fillRect(box.x + s * cw, box.y + box.h - (m + 1) * ch, Math.ceil(cw), Math.ceil(ch));
    }
  }
}

/** Khung xương: giữ tỉ lệ, căn giữa trong khung; khớp không thấy rõ không vẽ. */
function drawSkeleton(ctx: Ctx, figure: Skeleton, box: Rect, color: string, reveal: number): void {
  const seen = figure.points.filter((p): p is { x: number; y: number } => p !== null);
  if (seen.length === 0) return;
  const xs = seen.map((p) => p.x);
  const ys = seen.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const w = Math.max(...xs) - minX || 1;
  const h = Math.max(...ys) - minY || 1;
  const scale = Math.min(box.w / w, box.h / h) * 0.86;
  const ox = box.x + (box.w - w * scale) / 2;
  const oy = box.y + (box.h - h * scale) / 2;
  const at = (p: { x: number; y: number }) => ({ x: ox + (p.x - minX) * scale, y: oy + (p.y - minY) * scale });
  const unit = Math.max(2, Math.min(box.w, box.h) / 60);
  ctx.globalAlpha *= reveal;
  ctx.strokeStyle = color;
  ctx.lineWidth = unit;
  ctx.lineCap = 'round';
  for (const [a, b] of figure.edges) {
    const p = figure.points[a];
    const q = figure.points[b];
    if (!p || !q) continue;
    const from = at(p);
    const to = at(q);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }
  ctx.fillStyle = C.ink;
  for (const p of seen) {
    const c = at(p);
    ctx.beginPath();
    ctx.arc(c.x, c.y, unit * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineCap = 'butt';
}

/** Vẽ một mẫu trong khung (nền sáng cho khung xương, nền tối của thang màu cho ảnh phổ). */
export function drawFigure(ctx: Ctx, figure: SampleFigure, box: Rect, color: string, reveal: number): void {
  const alpha = ctx.globalAlpha;
  if (figure.type === 'spectrogram') drawSpectrogram(ctx, figure, box, reveal);
  else drawSkeleton(ctx, figure, box, color, reveal);
  ctx.globalAlpha = alpha;
}
