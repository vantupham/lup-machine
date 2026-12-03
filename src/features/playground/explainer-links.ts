import type { PlaygroundAlgo } from './catalog';

/** Liên kết "Xem tiếp" dưới phần giải thích của mỗi thuật toán (liên kết nội bộ: giúp người học và máy tìm kiếm). */
export type ExplainerLink =
  | { readonly kind: 'algo'; readonly algo: PlaygroundAlgo }
  | { readonly kind: 'lesson'; readonly lessonId: string }
  | { readonly kind: 'studio' };

export const EXPLAINER_LINKS: Readonly<Record<PlaygroundAlgo, readonly ExplainerLink[]>> = {
  knn: [{ kind: 'studio' }, { kind: 'lesson', lessonId: 'day-may-phan-biet-hinh' }, { kind: 'algo', algo: 'k-means' }],
  'decision-tree': [{ kind: 'studio' }, { kind: 'algo', algo: 'knn' }],
  'linear-regression': [{ kind: 'algo', algo: 'gradient-descent' }, { kind: 'studio' }],
  'gradient-descent': [{ kind: 'algo', algo: 'linear-regression' }, { kind: 'algo', algo: 'neural-network' }],
  'k-means': [{ kind: 'algo', algo: 'knn' }],
  'neural-network': [{ kind: 'studio' }, { kind: 'algo', algo: 'gradient-descent' }],
};
