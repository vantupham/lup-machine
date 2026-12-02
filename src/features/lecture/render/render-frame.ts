import type { Cue } from '@/core/lecture/subtitles';
import { LECTURE_STEPS, uniqueCredits, visualImageIds, type LectureScene, type LectureScript, type SceneVisual } from '../lecture-script';
import type { LectureTimeline } from '../script-timeline';
import { drawLines, fitOneLine, font, wrapToWidth, type Ctx } from './canvas-text';
import { VIDEO_COLORS as C } from './palette';
import { paintData, paintLimits, paintOutro, paintSummary, paintTitle } from './paint-basic';
import { paintBackgrounds, paintDataCheck, paintQuality } from './paint-step2';
import { paintEmbedding, paintFeatures } from './paint-step3';
import { paintCam, paintLearningStep, paintMistakes, paintPrototypes } from './paint-step45';
import { paintNewImage, paintNotes, paintOddImage } from './paint-step6';
import { paintEvaluation, paintExperiments, paintNetwork, paintTraining } from './paint-charts';
import { paintCredits, paintPixels } from './paint-step1';
import type { PaintEnv } from './paint-env';
import type { Rect } from './frame-layout';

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
  }
}

/**
 * Thanh tiêu đề: nhãn "Bước n/6" giống thanh bước trong Studio, tên cảnh, và 6 vạch tiến độ
 * (vạch của các bước đã qua tô màu). Cảnh ngoài 6 bước (mở đầu, tổng kết) chỉ có tên cảnh.
 */
function paintHeader(ctx: Ctx, scene: LectureScene, env: PaintEnv): void {
  const { header, fonts } = env.layout;
  const midY = header.y + header.h / 2;
  const segW = fonts.small * 1.1;
  const segGap = fonts.small * 0.3;
  // Khổ dọc hẹp: nhãn "Bước n/6" đã đủ, bỏ 6 vạch để tên cảnh không bị cắt.
  const hasBars = scene.step !== null && env.layout.size.width > env.layout.size.height;
  const barsW = hasBars ? LECTURE_STEPS * segW + (LECTURE_STEPS - 1) * segGap : 0;
  let x = header.x;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  if (scene.step) {
    ctx.font = font(fonts.small, 700);
    const label = env.t('lecture.canvas.stepLabel', { n: scene.step, total: LECTURE_STEPS });
    const padX = fonts.small * 0.6;
    const pillW = ctx.measureText(label).width + padX * 2;
    const pillH = fonts.small * 1.6;
    ctx.fillStyle = C.primary;
    ctx.beginPath();
    ctx.roundRect(x, midY - pillH / 2, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, x + padX, midY);
    x += pillW + fonts.small * 0.8;
    for (let i = 0; hasBars && i < LECTURE_STEPS; i++) {
      ctx.fillStyle = i < scene.step ? C.primary : C.rule;
      ctx.fillRect(header.x + header.w - barsW + i * (segW + segGap), midY - 3, segW, 6);
    }
  }
  // Tên cảnh: thu nhỏ chữ (tới cỡ chữ thân bài) trước khi phải cắt bớt.
  const room = header.x + header.w - barsW - (hasBars ? fonts.body : 0) - x;
  let titleSize = fonts.title;
  ctx.font = font(titleSize, 700);
  while (titleSize > fonts.body && ctx.measureText(scene.title).width > room) ctx.font = font(--titleSize, 700);
  ctx.fillStyle = C.ink;
  ctx.fillText(fitOneLine(ctx, scene.title, room), x, midY);
  ctx.fillStyle = C.rule;
  ctx.fillRect(header.x, header.y + header.h - 2, header.w, 2);
}

/** Dòng ghi công nhỏ ngay dưới hình, khi cảnh đang hiện ảnh có giấy phép (CC BY yêu cầu ghi tác giả, giấy phép). */
function paintCreditLine(ctx: Ctx, script: LectureScript, scene: LectureScene, env: PaintEnv): void {
  const ids = new Set(visualImageIds(scene.visual));
  const credits = uniqueCredits(script.images.filter((ref) => ids.has(ref.id)).map((ref) => ref.credit));
  if (credits.length === 0) return;
  const { visual, fonts } = env.layout;
  const byLicense = new Map<string, string[]>();
  for (const c of credits) byLicense.set(c.license, [...(byLicense.get(c.license) ?? []), c.author]);
  const list = [...byLicense].map(([license, authors]) => `${authors.join(', ')} (${license})`).join('; ');
  ctx.font = font(Math.round(fonts.small * 0.75));
  ctx.fillStyle = C.muted;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText(fitOneLine(ctx, env.t('lecture.canvas.creditLine', { list }), visual.w), visual.x + visual.w, visual.y + visual.h + 2);
  ctx.textAlign = 'left';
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

/** Vẽ một khung hình hoàn chỉnh: dùng chung cho xem trước và xuất video (xem sao, xuất vậy). */
export function renderFrame(ctx: Ctx, input: FrameInput, env: PaintEnv): void {
  const { size, visual } = env.layout;
  ctx.save();
  try {
    ctx.globalAlpha = 1;
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, size.width, size.height);
    const { index, progress } = sceneAt(input.timeline, input.time);
    const scene = input.script.scenes[index];
    if (scene) {
      // Cảnh kết chiếm cả khung, không có thanh tiêu đề cảnh.
      const isOutro = scene.visual.kind === 'outro';
      if (!isOutro) paintHeader(ctx, scene, env);
      ctx.save();
      try {
        ctx.textAlign = 'left';
        paintVisual(ctx, scene.visual, isOutro ? { x: 0, y: 0, w: size.width, h: size.height } : visual, progress, env);
      } finally {
        ctx.restore();
      }
      paintCreditLine(ctx, input.script, scene, env);
    }
    const cue = input.burnSubtitles ? cueAt(input.timeline.cues, input.time) : null;
    if (cue) paintSubtitle(ctx, cue, env);
  } finally {
    ctx.restore();
  }
}
