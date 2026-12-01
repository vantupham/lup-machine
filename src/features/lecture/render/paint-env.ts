import type { TFunction } from 'i18next';
import type { SceneVisual } from '../lecture-script';
import type { Ctx } from './canvas-text';
import type { FrameLayout, Rect } from './frame-layout';

/** Một ảnh thật đã làm mờ khuôn mặt, sẵn sàng vẽ lên khung hình. */
export interface LectureImageAsset {
  readonly source: CanvasImageSource;
  /** Điểm ảnh RGBA (cạnh `size`) để hiện giá trị số; null khi không đọc được. */
  readonly rgba: Uint8ClampedArray | null;
  readonly size: number;
}

/** Những thứ mọi hàm vẽ cảnh cần: chữ theo ngôn ngữ, cỡ chữ của khung, ảnh thật đã làm mờ mặt. */
export interface PaintEnv {
  readonly t: TFunction;
  readonly language: string;
  readonly layout: FrameLayout;
  /** Ảnh theo id mẫu (đã làm mờ khuôn mặt); thiếu ảnh nào thì cảnh vẽ không có ảnh đó. */
  readonly images: ReadonlyMap<string, LectureImageAsset>;
}

export type Painter<K extends SceneVisual['kind']> = (
  ctx: Ctx,
  visual: Extract<SceneVisual, { kind: K }>,
  rect: Rect,
  /** Tiến độ của cảnh, 0 → 1: dùng để hiện dần hình. */
  progress: number,
  env: PaintEnv,
) => void;

export function formatNumber(env: PaintEnv, value: number, digits = 0): string {
  return value.toLocaleString(env.language, { maximumFractionDigits: digits });
}

export function formatPercent(env: PaintEnv, fraction: number, digits = 1): string {
  return `${formatNumber(env, Number((fraction * 100).toFixed(digits)), digits)}%`;
}

/** Ảnh vẽ được theo id (bỏ qua id rỗng hoặc chưa tải). */
export function imageSource(env: PaintEnv, id: string | null | undefined): CanvasImageSource | null {
  return id ? (env.images.get(id)?.source ?? null) : null;
}
