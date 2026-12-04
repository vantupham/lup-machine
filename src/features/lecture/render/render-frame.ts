import type { Cue } from '@/core/lecture/subtitles';
import { LECTURE_STEPS, uniqueCredits, visualImageIds, type LectureScene, type LectureScript, type SceneVisual } from '../lecture-script';
import type { LectureTimeline } from '../script-timeline';
import { drawLines, fitOneLine, font, wrapToWidth, type Ctx } from './canvas-text';
import { VIDEO_COLORS as C } from './palette';
import { paintCover, paintData, paintLimits, paintOutro, paintSummary, paintTitle } from './paint-basic';
import { paintBackgrounds, paintDataCheck, paintQuality } from './paint-step2';
import { paintEmbedding, paintFeatures } from './paint-step3';
import { paintCam, paintLearningStep, paintMistakes, paintPrototypes } from './paint-step45';
import { paintNewImage, paintNotes, paintOddImage } from './paint-step6';
import { paintEvaluation, paintExperiments, paintNetwork, paintTraining } from './paint-charts';
import { paintCredits, paintPixels } from './paint-step1';
import type { PaintEnv } from './paint-env';
import { paintImportance, paintPrediction, paintRegression, paintSample, paintTrials, paintVector } from './paint-trial';
import type { FrameSize, Rect } from './frame-layout';
import { KARAOKE_SAFE_ZONE, karaokeAt } from './karaoke';
import { ambientScale, calloutPop, sceneCallout, stepTheme, sweepAt, transitionFor, transitionMotion, type StepTheme } from './frame-style';

export interface FrameInput {
  readonly script: LectureScript;
  readonly timeline: LectureTimeline;
  /** Giây tính từ đầu video. */
  readonly time: number;
  /** In phụ đề lên hình. */
  readonly burnSubtitles: boolean;
}

/** Cảnh đang chiếu ở thời điểm `time` và tiến độ 0–1 của nó (khoảng nghỉ giữa hai cảnh thuộc cảnh trước). */
export function sceneAt(timeline: LectureTimeline, time: number): { readonly index: number; readonly progress: number } {
  const scenes = timeline.scenes;
  if (scenes.length === 0) return { index: -1, progress: 0 };
  let index = scenes.findIndex((s, i) => time < (scenes[i + 1]?.start ?? Number.POSITIVE_INFINITY) && time >= s.start);
  if (index < 0) index = time < (scenes[0]?.start ?? 0) ? 0 : scenes.length - 1;
  const scene = scenes[index]!;
  const end = scenes[index + 1]?.start ?? scene.end;
  const span = Math.max(1e-6, end - scene.start);
  return { index, progress: Math.min(1, Math.max(0, (time - scene.start) / span)) };
}

export function cueAt(cues: readonly Cue[], time: number): Cue | null {
  return cues.find((c) => time >= c.start && time < c.end) ?? null;
}

function paintVisual(ctx: Ctx, visual: SceneVisual, rect: Rect, progress: number, env: PaintEnv): void {
  switch (visual.kind) {
    case 'cover':
      return paintCover(ctx, visual, rect, progress, env);
    case 'title':
      return paintTitle(ctx, visual, rect, progress, env);
    case 'data':
      return paintData(ctx, visual, rect, progress, env);
    case 'pixels':
      return paintPixels(ctx, visual, rect, progress, env);
    case 'credits':
      return paintCredits(ctx, visual, rect, progress, env);
    case 'quality':
      return paintQuality(ctx, visual, rect, progress, env);
    case 'data-check':
      return paintDataCheck(ctx, visual, rect, progress, env);
    case 'backgrounds':
      return paintBackgrounds(ctx, visual, rect, progress, env);
    case 'features':
      return paintFeatures(ctx, visual, rect, progress, env);
    case 'embedding':
      return paintEmbedding(ctx, visual, rect, progress, env);
    case 'network':
      return paintNetwork(ctx, visual, rect, progress, env);
    case 'training':
      return paintTraining(ctx, visual, rect, progress, env);
    case 'evaluation':
      return paintEvaluation(ctx, visual, rect, progress, env);
    case 'learning-step':
      return paintLearningStep(ctx, visual, rect, progress, env);
    case 'prototypes':
      return paintPrototypes(ctx, visual, rect, progress, env);
    case 'mistakes':
      return paintMistakes(ctx, visual, rect, progress, env);
    case 'cam':
      return paintCam(ctx, visual, rect, progress, env);
    case 'experiments':
      return paintExperiments(ctx, visual, rect, progress, env);
    case 'limits':
      return paintLimits(ctx, visual, rect, progress, env);
    case 'new-image':
      return paintNewImage(ctx, visual, rect, progress, env);
    case 'odd-image':
      return paintOddImage(ctx, visual, rect, progress, env);
    case 'notes':
      return paintNotes(ctx, visual, rect, progress, env);
    case 'summary':
      return paintSummary(ctx, visual, rect, progress, env);
    case 'outro':
      return paintOutro(ctx, visual, rect, progress, env);
    case 'sample':
      return paintSample(ctx, visual, rect, progress, env);
    case 'vector':
      return paintVector(ctx, visual, rect, progress, env);
    case 'trials':
      return paintTrials(ctx, visual, rect, progress, env);
    case 'importance':
      return paintImportance(ctx, visual, rect, progress, env);
    case 'regression':
      return paintRegression(ctx, visual, rect, progress, env);
    case 'prediction':
      return paintPrediction(ctx, visual, rect, progress, env);
  }
}

/** Nhãn "Bước n/6" màu của bước; trả về bề rộng đã chiếm. */
function paintStepPill(ctx: Ctx, step: number, env: PaintEnv, theme: StepTheme, x: number, midY: number): number {
  const { fonts } = env.layout;
  ctx.font = font(fonts.small, 700);
  const label = env.t('lecture.canvas.stepLabel', { n: step, total: LECTURE_STEPS });
  const padX = fonts.small * 0.6;
  const pillW = ctx.measureText(label).width + padX * 2;
  const pillH = fonts.small * 1.6;
  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.roundRect(x, midY - pillH / 2, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + padX, midY);
  return pillW;
}

/** Tên cảnh: thu nhỏ chữ (tới cỡ chữ thân bài) trước khi phải cắt bớt. */
function paintTitleText(ctx: Ctx, title: string, env: PaintEnv, x: number, midY: number, room: number): void {
  const { fonts } = env.layout;
  let titleSize = fonts.title;
  ctx.font = font(titleSize, 700);
  while (titleSize > fonts.body && ctx.measureText(title).width > room) ctx.font = font(--titleSize, 700);
  ctx.fillStyle = C.ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(fitOneLine(ctx, title, room), x, midY);
}

/**
 * Thanh tiêu đề: nhãn "Bước n/6" giống thanh bước trong Studio, tên cảnh, con số chính của cảnh, và 6 vạch tiến độ
 * (vạch của các bước đã qua tô màu của bước). Khổ dọc hẹp: hai hàng (nhãn + con số ở trên, tên cảnh đủ rộng ở dưới),
 * bỏ 6 vạch. Cảnh ngoài 6 bước (mở đầu, tổng kết) không có nhãn bước.
 */
function paintHeader(ctx: Ctx, scene: LectureScene, env: PaintEnv, theme: StepTheme, progress: number): void {
  const { header, fonts, size } = env.layout;
  const right = header.x + header.w;
  if (size.width < size.height) {
    const rowY = header.y + header.h * 0.25;
    const pillW = scene.step ? paintStepPill(ctx, scene.step, env, theme, header.x, rowY) + fonts.small : 0;
    paintCallout(ctx, scene, env, theme, progress, right, rowY, header.x + pillW);
    paintTitleText(ctx, scene.title, env, header.x, header.y + header.h * 0.7, header.w);
  } else {
    const midY = header.y + header.h / 2;
    const segW = fonts.small * 1.1;
    const segGap = fonts.small * 0.3;
    const barsW = scene.step ? LECTURE_STEPS * segW + (LECTURE_STEPS - 1) * segGap + fonts.body : 0;
    for (let i = 0; scene.step && i < LECTURE_STEPS; i++) {
      ctx.fillStyle = i < scene.step ? theme.accent : C.rule;
      ctx.fillRect(right - barsW + fonts.body + i * (segW + segGap), midY - 3, segW, 6);
    }
    const x = header.x + (scene.step ? paintStepPill(ctx, scene.step, env, theme, header.x, midY) + fonts.small * 0.8 : 0);
    const calloutW = paintCallout(ctx, scene, env, theme, progress, right - barsW, midY, x);
    paintTitleText(ctx, scene.title, env, x, midY, right - barsW - calloutW - x);
  }
  ctx.fillStyle = theme.accent;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(header.x, header.y + header.h - 2, header.w, 2);
  ctx.globalAlpha = 1;
}

/**
 * Nhãn "con số chính" của cảnh (điểm kiểm tra, số ảnh đúng, độ chắc chắn…), mép phải đặt tại `right`, giữa theo `midY`
 * (trong thanh tiêu đề, không che hình), bật lên sau khi cảnh vào. Không đủ chỗ (mép trái lấn qua `left`) thì bỏ.
 * Trả về bề rộng đã chiếm (kể cả khoảng cách) để tên cảnh chừa chỗ.
 */
function paintCallout(ctx: Ctx, scene: LectureScene, env: PaintEnv, theme: StepTheme, progress: number, right: number, midY: number, left: number): number {
  const callout = sceneCallout(scene.visual, env.language);
  if (!callout) return 0;
  const { fonts } = env.layout;
  const text = env.t(`lecture.canvas.callouts.${callout.key}`, { value: callout.value });
  ctx.font = font(fonts.body, 700);
  const padX = fonts.body * 0.6;
  const w = ctx.measureText(text).width + padX * 2;
  const h = fonts.body * 1.7;
  if (right - w < left) return 0;
  const pop = calloutPop(progress);
  if (pop > 0) {
    ctx.save();
    ctx.translate(right - w / 2, midY);
    ctx.scale(pop, pop);
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }
  return w + fonts.small;
}

/** Nền theo màu của bước: chuyển màu từ trên xuống, hai mảng màu mờ trôi chậm ở hai góc (đổi góc theo cảnh). */
function paintBackground(ctx: Ctx, size: FrameSize, theme: StepTheme, sceneIndex: number, progress: number): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, size.height);
  gradient.addColorStop(0, theme.bgTop);
  gradient.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size.width, size.height);
  const short = Math.min(size.width, size.height);
  const flip = sceneIndex % 2 === 0;
  const drift = progress * short * 0.04;
  ctx.fillStyle = theme.glow;
  ctx.globalAlpha = 0.08;
  ctx.beginPath();
  ctx.arc(flip ? size.width + drift - short * 0.1 : -drift + short * 0.1, short * 0.05, short * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.06;
  ctx.beginPath();
  ctx.arc(flip ? -drift : size.width + drift, size.height - short * 0.05, short * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** Dải màu của bước quét ngang khung lúc chuyển cảnh. */
function paintSweep(ctx: Ctx, size: FrameSize, theme: StepTheme, elapsed: number): void {
  const sweep = sweepAt(elapsed);
  if (!sweep) return;
  ctx.globalAlpha = sweep.alpha;
  ctx.fillStyle = theme.accent;
  ctx.fillRect(sweep.left * size.width, 0, size.width * 0.35, size.height);
  ctx.globalAlpha = 1;
}

/** Dòng ghi công nhỏ ngay dưới hình, khi cảnh đang hiện ảnh có giấy phép (CC BY yêu cầu ghi tác giả, giấy phép). */
function paintCreditLine(ctx: Ctx, script: LectureScript, scene: LectureScene, env: PaintEnv): void {
  const ids = new Set(visualImageIds(scene.visual));
  const credits = uniqueCredits(script.images.filter((ref) => ids.has(ref.id)).map((ref) => ref.credit));
  if (credits.length === 0) return;
  const { visual, fonts, size } = env.layout;
  const byLicense = new Map<string, string[]>();
  for (const c of credits) byLicense.set(c.license, [...(byLicense.get(c.license) ?? []), c.author]);
  const list = [...byLicense].map(([license, authors]) => `${authors.join(', ')} (${license})`).join('; ');
  ctx.font = font(Math.round(fonts.small * 0.75));
  ctx.fillStyle = C.muted;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  // Bìa chiếm cả khung (ảnh nằm giữa khung): ghi công đặt sát đáy khung để không đè lên ảnh.
  const y = scene.visual.kind === 'cover' ? size.height - fonts.small * 1.2 : visual.y + visual.h + 2;
  ctx.fillText(fitOneLine(ctx, env.t('lecture.canvas.creditLine', { list }), visual.w), visual.x + visual.w, y);
  ctx.textAlign = 'left';
}

/** Màu từ đang đọc trong phụ đề karaoke: vàng sáng trên viền tối, nổi trên mọi nền. */
const KARAOKE_ACTIVE = '#facc15';
/** Phụ đề karaoke tối đa ngần này dòng (nhiều hơn sẽ lấn lên hình). */
const KARAOKE_MAX_LINES = 3;

/** Xếp các từ thành dòng vừa `maxWidth` (giữ nguyên từ, không cắt giữa từ). */
function karaokeLines(ctx: Ctx, words: readonly string[], maxWidth: number): number[][] {
  const lines: number[][] = [[]];
  let width = 0;
  const space = ctx.measureText(' ').width;
  words.forEach((word, i) => {
    const w = ctx.measureText(word).width;
    if (lines.at(-1)!.length > 0 && width + space + w > maxWidth) {
      lines.push([]);
      width = 0;
    }
    width += (lines.at(-1)!.length > 0 ? space : 0) + w;
    lines.at(-1)!.push(i);
  });
  return lines;
}

/**
 * Phụ đề bản ngắn (karaoke): chữ to đậm, viền tối, từ đang đọc sáng màu vàng. Khổ dọc đặt trong vùng an toàn
 * (tránh nút bên phải và đáy của ứng dụng điện thoại); khổ ngang dùng dải phụ đề thường.
 */
function paintKaraoke(ctx: Ctx, cue: Cue, time: number, env: PaintEnv): void {
  const { size, subtitle, fonts } = env.layout;
  const portrait = size.width < size.height;
  const centerX = portrait ? size.width * KARAOKE_SAFE_ZONE.centerX : subtitle.x + subtitle.w / 2;
  const maxWidth = portrait ? size.width * KARAOKE_SAFE_ZONE.maxWidth : subtitle.w;
  const bottom = portrait ? size.height * KARAOKE_SAFE_ZONE.bottom : subtitle.y + subtitle.h;
  const { words, active } = karaokeAt(cue, time);
  // Chữ to nhất có thể nhưng gọn trong tối đa 3 dòng và không từ nào tràn mép (tên lớp dài, câu dài).
  let textSize = Math.round(fonts.subtitle * 1.2);
  const minSize = Math.round(fonts.subtitle * 0.65);
  let lines: number[][] = [];
  for (;;) {
    ctx.font = font(textSize, 700);
    lines = karaokeLines(ctx, words, maxWidth);
    const widest = Math.max(0, ...words.map((w) => ctx.measureText(w).width));
    if ((lines.length <= KARAOKE_MAX_LINES && widest <= maxWidth) || textSize <= minSize) break;
    textSize--;
  }
  const lineH = textSize * 1.3;
  const space = ctx.measureText(' ').width;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = textSize * 0.18;
  ctx.strokeStyle = 'rgba(17, 24, 39, 0.92)';
  lines.forEach((line, row) => {
    const widths = line.map((i) => ctx.measureText(words[i] ?? '').width);
    let x = centerX - (widths.reduce((s, w) => s + w, 0) + space * (line.length - 1)) / 2;
    const y = bottom - (lines.length - 1 - row) * lineH - textSize * 0.25;
    line.forEach((i, k) => {
      const word = words[i] ?? '';
      ctx.strokeText(word, x, y);
      ctx.fillStyle = i === active ? KARAOKE_ACTIVE : C.subtitleInk;
      ctx.fillText(word, x, y);
      x += (widths[k] ?? 0) + space;
    });
  });
}

function paintSubtitle(ctx: Ctx, cue: Cue, env: PaintEnv): void {
  const { subtitle, fonts } = env.layout;
  ctx.font = font(fonts.subtitle, 600);
  const lines = cue.text.split('\n').flatMap((line) => wrapToWidth(ctx, line, subtitle.w - fonts.subtitle * 1.2));
  const lineH = fonts.subtitle * 1.25;
  const boxH = lines.length * lineH + fonts.subtitle * 0.6;
  const boxW = Math.min(subtitle.w, Math.max(0, ...lines.map((l) => ctx.measureText(l).width)) + fonts.subtitle * 1.2);
  const x = subtitle.x + (subtitle.w - boxW) / 2;
  const y = subtitle.y + subtitle.h - boxH;
  ctx.fillStyle = C.subtitleBg;
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, boxH, fonts.subtitle * 0.3);
  ctx.fill();
  ctx.fillStyle = C.subtitleInk;
  ctx.textAlign = 'center';
  drawLines(ctx, lines, subtitle.x + subtitle.w / 2, y + fonts.subtitle * 0.3, lineH);
  ctx.textAlign = 'left';
}

/**
 * Cảnh có hình thưa (sơ đồ mạng, bảng soát dữ liệu, ảnh trùng, giới hạn): ở khổ dọc, hình chiếm phần trên,
 * phần dưới là thẻ "Điều cần nhớ" chữ to: khung không còn trống nửa dưới, người xem nhớ được ý chính.
 */
const KEY_CARDS: Readonly<Partial<Record<SceneVisual['kind'], string>>> = {
  network: 'network',
  quality: 'quality',
  'data-check': 'dataCheck',
  limits: 'limits',
};
/** Phần chiều cao vùng hình dành cho hình khi có thẻ "Điều cần nhớ". */
const KEY_CARD_VISUAL_SHARE = 0.58;

/** Cảnh Giới hạn liệt kê các lớp thành chip: nhiều lớp thì cần đủ chiều cao, không chia chỗ cho thẻ. */
const LIMITS_CARD_MAX_CLASSES = 4;

export function keyCardOf(scene: LectureScene, env: PaintEnv): string | null {
  if (env.layout.size.width >= env.layout.size.height) return null;
  if (scene.visual.kind === 'limits' && scene.visual.classNames.length > LIMITS_CARD_MAX_CLASSES) return null;
  return KEY_CARDS[scene.visual.kind] ?? null;
}

/**
 * Câu chốt vừa khít thẻ: thu nhỏ chữ (từ cỡ tên cảnh xuống cỡ thân bài) tới khi mọi dòng nằm gọn;
 * vẫn không vừa thì giữ số dòng vừa chỗ và kết thúc bằng "…" (không cắt ngang ý mà không báo).
 */
export function fitKeyCardText(ctx: Ctx, text: string, width: number, height: number, sizes: { readonly max: number; readonly min: number }): { readonly size: number; readonly lines: string[] } {
  for (let size = sizes.max; size >= sizes.min; size--) {
    ctx.font = font(size, 700);
    const lines = wrapToWidth(ctx, text, width);
    if (lines.length * size * 1.25 <= height) return { size, lines };
  }
  ctx.font = font(sizes.min, 700);
  const lines = wrapToWidth(ctx, text, width);
  const fit = Math.max(1, Math.floor(height / (sizes.min * 1.25)));
  if (lines.length <= fit) return { size: sizes.min, lines };
  const kept = lines.slice(0, fit);
  kept[fit - 1] = fitOneLine(ctx, `${kept[fit - 1]} …`, width);
  return { size: sizes.min, lines: kept };
}

/** Thẻ "Điều cần nhớ": nền trắng mờ, vạch màu của bước, nhãn nhỏ và câu chốt chữ to; trượt lên sau khi cảnh vào. */
function paintKeyCard(ctx: Ctx, key: string, box: Rect, env: PaintEnv, theme: StepTheme, progress: number): void {
  const reveal = Math.min(1, Math.max(0, (progress - 0.2) / 0.12));
  if (reveal <= 0) return;
  const { fonts } = env.layout;
  const y = box.y + (1 - reveal) * fonts.body * 2;
  ctx.globalAlpha = reveal;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.roundRect(box.x, y, box.w, box.h, fonts.body * 0.6);
  ctx.fill();
  ctx.fillStyle = theme.accent;
  ctx.fillRect(box.x, y + fonts.body * 0.6, fonts.small * 0.4, box.h - fonts.body * 1.2);
  const pad = fonts.body * 1.1;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = font(fonts.small, 700);
  ctx.fillStyle = theme.accent;
  ctx.fillText(env.t('lecture.canvas.keyCardLabel'), box.x + pad, y + pad * 0.8);
  const textTop = pad * 0.8 + fonts.small * 1.8;
  const fitted = fitKeyCardText(ctx, env.t(`lecture.canvas.keyCards.${key}`), box.w - pad * 2, box.h - textTop - pad * 0.8, { max: fonts.title, min: fonts.body });
  ctx.font = font(fitted.size, 700);
  ctx.fillStyle = C.ink;
  drawLines(ctx, fitted.lines, box.x + pad, y + textTop, fitted.size * 1.25);
  ctx.globalAlpha = 1;
}

interface SceneClock {
  readonly index: number;
  /** Tiến độ cảnh 0 → 1. */
  readonly progress: number;
  /** Số giây kể từ đầu cảnh (cho chuyển cảnh). */
  readonly elapsed: number;
}

/** Thanh tiêu đề và hình của cảnh, vào bằng chuyển cảnh riêng của cảnh, hình phóng rất chậm suốt cảnh. */
function paintScene(ctx: Ctx, scene: LectureScene, env: PaintEnv, theme: StepTheme, clock: SceneClock): void {
  const { size, visual, fonts } = env.layout;
  // Cảnh đầu (bìa) hiện rõ ngay từ khung đầu tiên: đó là ảnh xem trước của video, không có hiệu ứng vào.
  const motion = clock.index === 0 ? { dx: 0, dy: 0, scale: 1, alpha: 1 } : transitionMotion(transitionFor(clock.index), clock.elapsed, size.width, size.height);
  // Bìa và cảnh kết chiếm cả khung, không có thanh tiêu đề cảnh.
  const isOutro = scene.visual.kind === 'outro' || scene.visual.kind === 'cover';
  const keyCard = keyCardOf(scene, env);
  const fullArea = isOutro ? { x: 0, y: 0, w: size.width, h: size.height } : visual;
  const area = keyCard ? { ...fullArea, h: fullArea.h * KEY_CARD_VISUAL_SHARE } : fullArea;
  ctx.save();
  try {
    ctx.globalAlpha = motion.alpha;
    ctx.translate(size.width / 2 + motion.dx, size.height / 2 + motion.dy);
    ctx.scale(motion.scale, motion.scale);
    ctx.translate(-size.width / 2, -size.height / 2);
    if (!isOutro) paintHeader(ctx, scene, env, theme, clock.progress);
    ctx.save();
    try {
      // Phóng chậm quanh tâm vùng hình (không phóng thanh tiêu đề); cắt theo vùng hình (chừa một chút cho nét
      // vẽ sát mép) để hình phóng to không lấn lên thanh tiêu đề hay xuống dòng ghi công.
      const pad = isOutro ? 0 : fonts.small * 0.5;
      ctx.beginPath();
      ctx.rect(area.x - pad, area.y - pad, area.w + 2 * pad, area.h + 2 * pad);
      ctx.clip();
      const zoom = ambientScale(clock.progress);
      ctx.translate(area.x + area.w / 2, area.y + area.h / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-(area.x + area.w / 2), -(area.y + area.h / 2));
      ctx.textAlign = 'left';
      paintVisual(ctx, scene.visual, area, clock.progress, env);
    } finally {
      ctx.restore();
    }
    if (keyCard) {
      const gap = fonts.body;
      paintKeyCard(ctx, keyCard, { x: fullArea.x, y: area.y + area.h + gap, w: fullArea.w, h: fullArea.h - area.h - gap }, env, theme, clock.progress);
    }
  } finally {
    ctx.restore();
  }
}

/**
 * Dự án không phải ảnh: mọi chữ trên hình được tra trước theo khóa có hậu tố của loại dự án
 * (ví dụ `lecture.canvas.summaryLabel_tabular` "dòng Kiểm tra đoán đúng"), không có thì dùng khóa chung.
 */
export function subjectEnv(env: PaintEnv, subject: LectureScript['subject']): PaintEnv {
  if (!subject) return env;
  const t = ((key: string, options?: Record<string, unknown>) => env.t(key, { context: subject, ...options })) as unknown as PaintEnv['t'];
  return { ...env, t };
}

/** Vẽ một khung hình hoàn chỉnh: dùng chung cho xem trước và xuất video (xem sao, xuất vậy). */
export function renderFrame(ctx: Ctx, input: FrameInput, baseEnv: PaintEnv): void {
  const env = subjectEnv(baseEnv, input.script.subject);
  const { size } = env.layout;
  ctx.save();
  try {
    ctx.globalAlpha = 1;
    const { index, progress } = sceneAt(input.timeline, input.time);
    const scene = input.script.scenes[index];
    const theme = stepTheme(scene?.step ?? null);
    paintBackground(ctx, size, theme, index, progress);
    if (scene) {
      const elapsed = input.time - (input.timeline.scenes[index]?.start ?? 0);
      paintScene(ctx, scene, env, theme, { index, progress, elapsed });
      if (index > 0) paintSweep(ctx, size, theme, elapsed);
      // Sau dải quét: dòng ghi công ảnh (CC BY) không bao giờ bị che.
      paintCreditLine(ctx, input.script, scene, env);
    }
    const cue = input.burnSubtitles ? cueAt(input.timeline.cues, input.time) : null;
    if (cue && input.script.format === 'short') paintKaraoke(ctx, cue, input.time, env);
    else if (cue) paintSubtitle(ctx, cue, env);
  } finally {
    ctx.restore();
  }
}
