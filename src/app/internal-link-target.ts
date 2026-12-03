import type { PlaygroundAlgo } from '../features/playground/catalog';

/** Đích của một liên kết nội bộ (thuật toán, bài học, trang Mô hình): tên lấy từ nội dung, không viết lại. */
export type InternalLinkTarget =
  | { readonly kind: 'algo'; readonly algo: PlaygroundAlgo }
  | { readonly kind: 'lesson'; readonly lessonId: string }
  | { readonly kind: 'studio' };

export function internalLinkKey(target: InternalLinkTarget): string {
  return target.kind === 'algo' ? target.algo : target.kind === 'lesson' ? target.lessonId : 'studio';
}
