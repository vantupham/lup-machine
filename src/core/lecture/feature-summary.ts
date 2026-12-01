/**
 * Số liệu Bước 3 "Biểu diễn" cho video bài giảng, tính từ vector đặc trưng thật của dự án:
 * bản đồ 2D bằng PCA (giống bản đồ trong Studio) và tỉ lệ ảnh có "ảnh giống nhất" cùng lớp.
 */
import { fitPca2, projectPca } from '@/core/ml/pca';

export interface FeatureItem {
  readonly id: string;
  readonly label: number;
  readonly vector: ArrayLike<number>;
}

export interface MapPoint {
  readonly id: string;
  readonly label: number;
  /** Toạ độ đã chuẩn hoá về [0, 1] (giữ tỉ lệ hai trục). */
  readonly x: number;
  readonly y: number;
}

export interface FeatureSummary {
  readonly points: readonly MapPoint[];
  /** Tỉ lệ phương sai hai trục PCA giữ được. */
  readonly explained: readonly [number, number];
  /** Tỉ lệ ảnh mà ảnh giống nhất (cosine, đủ mọi chiều) cùng lớp; null khi chưa đủ ảnh. */
  readonly nearestSameClass: number | null;
}

/** Ít hơn ngần này ảnh thì bản đồ 2D không có ý nghĩa. */
const MIN_POINTS = 3;

/** Với mỗi ảnh, tìm ảnh khác giống nó nhất (cosine) và xem có cùng lớp không. */
export function nearestSameClassRate(items: readonly FeatureItem[]): number | null {
  if (items.length < 2) return null;
  // Chuẩn hoá mỗi vector MỘT lần: cosine của cặp nào cũng chỉ còn là một tích vô hướng.
  const unit = items.map((item) => {
    const v = Float64Array.from(item.vector as ArrayLike<number>);
    let norm = 0;
    for (const x of v) norm += x * x;
    norm = Math.sqrt(norm);
    if (norm > 0) for (let k = 0; k < v.length; k++) v[k]! /= norm;
    return v;
  });
  let same = 0;
  unit.forEach((a, i) => {
    let best = -Infinity;
    let bestLabel = -1;
    unit.forEach((b, j) => {
      if (i === j) return;
      let s = 0;
      for (let k = 0; k < a.length; k++) s += a[k]! * b[k]!;
      if (s > best) {
        best = s;
        bestLabel = items[j]!.label;
      }
    });
    if (bestLabel === items[i]!.label) same++;
  });
  return same / items.length;
}

export function summarizeFeatures(items: readonly FeatureItem[]): FeatureSummary | null {
  if (items.length < MIN_POINTS) return null;
  const model = fitPca2(items.map((item) => item.vector));
  const raw = items.map((item) => projectPca(model, item.vector));
  const xs = raw.map(([x]) => x);
  const ys = raw.map(([, y]) => y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  // Một thang chung cho hai trục: khoảng cách trên bản đồ không bị kéo méo.
  const span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY) || 1;
  const offsetX = (1 - (Math.max(...xs) - minX) / span) / 2;
  const offsetY = (1 - (Math.max(...ys) - minY) / span) / 2;
  return {
    points: items.map((item, i) => ({
      id: item.id,
      label: item.label,
      x: offsetX + ((raw[i]![0] - minX) / span),
      y: offsetY + ((raw[i]![1] - minY) / span),
    })),
    explained: model.explainedVarianceRatio,
    nearestSameClass: nearestSameClassRate(items),
  };
}
