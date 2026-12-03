/**
 * Trang Thuật ngữ: nhóm, neo (#…) và liên kết "Gặp ở đâu" của từng thuật ngữ trong bảng glossary.terms.
 * Định nghĩa và ví dụ lấy nguyên từ glossary.terms (cùng nội dung với ô giải thích trong ứng dụng).
 * Chỉ dữ liệu thuần: bước prerender lúc build cũng dùng.
 */
import type { InternalLinkTarget } from '../../app/internal-link-target';

export type GlossaryGroupId = 'data' | 'training' | 'evaluation' | 'algorithms';

export interface GlossaryGroup {
  readonly id: GlossaryGroupId;
  readonly terms: readonly string[];
}

export const GLOSSARY_GROUPS: readonly GlossaryGroup[] = [
  { id: 'data', terms: ['vector', 'feature', 'normalize', 'seed'] },
  { id: 'training', terms: ['epoch', 'loss', 'learningRate', 'batch', 'overfit', 'neuralNet', 'mobilenet', 'softmax', 'logit'] },
  { id: 'evaluation', terms: ['confusion', 'precision', 'recall', 'threshold', 'r2', 'rmse'] },
  { id: 'algorithms', terms: ['knn', 'cosine', 'pca', 'umap', 'tfidf', 'mel'] },
];

/** Neo trên trang /thuat-ngu (chữ thường, không dấu): /thuat-ngu/#qua-khop. */
export const TERM_ANCHORS: Readonly<Record<string, string>> = {
  vector: 'vector',
  feature: 'dac-trung',
  normalize: 'chuan-hoa',
  seed: 'seed',
  epoch: 'epoch',
  loss: 'loss',
  learningRate: 'learning-rate',
  batch: 'batch-size',
  overfit: 'qua-khop',
  neuralNet: 'mang-no-ron',
  mobilenet: 'mobilenetv2',
  softmax: 'softmax',
  logit: 'logit',
  confusion: 'ma-tran-nham-lan',
  precision: 'precision',
  recall: 'recall',
  threshold: 'nguong-tin-cay',
  r2: 'r2',
  rmse: 'rmse',
  knn: 'k-nn',
  cosine: 'cosine',
  pca: 'pca',
  umap: 'umap',
  tfidf: 'tf-idf',
  mel: 'anh-pho-mel',
};

const STUDIO: InternalLinkTarget = { kind: 'studio' };

/** "Gặp ở đâu": trang có dùng thuật ngữ (theo bản nháp đã duyệt docs/ke-hoach/S6-thuat-ngu-hoi-dap.md). */
export const TERM_LINKS: Readonly<Record<string, readonly InternalLinkTarget[]>> = {
  vector: [{ kind: 'lesson', lessonId: 'day-may-phan-biet-hinh' }],
  feature: [{ kind: 'lesson', lessonId: 'day-may-phan-biet-hinh' }],
  normalize: [{ kind: 'algo', algo: 'knn' }],
  seed: [STUDIO],
  epoch: [STUDIO],
  loss: [{ kind: 'algo', algo: 'gradient-descent' }, { kind: 'algo', algo: 'neural-network' }],
  learningRate: [{ kind: 'algo', algo: 'gradient-descent' }],
  batch: [STUDIO],
  overfit: [{ kind: 'algo', algo: 'decision-tree' }],
  neuralNet: [{ kind: 'algo', algo: 'neural-network' }],
  mobilenet: [STUDIO],
  softmax: [STUDIO],
  logit: [STUDIO],
  confusion: [{ kind: 'lesson', lessonId: 'ai-hoc-nham' }],
  precision: [STUDIO],
  recall: [STUDIO],
  threshold: [STUDIO],
  r2: [STUDIO],
  rmse: [STUDIO],
  knn: [{ kind: 'algo', algo: 'knn' }],
  cosine: [STUDIO],
  pca: [STUDIO],
  umap: [STUDIO],
  tfidf: [STUDIO],
  mel: [STUDIO],
};

export const glossaryTermIds = (): string[] => GLOSSARY_GROUPS.flatMap((g) => g.terms);
