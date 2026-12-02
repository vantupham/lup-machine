/** Cảnh Bước 3 (Biểu diễn) của video bài giảng Studio ảnh: phễu MobileNetV2, vector đặc trưng, bản đồ 2D. */
import { FEATURE_DIM } from '@/core/ml/feature-model';
import { cosineSimilarity } from '@/core/ml/metrics';
import { denseParams, MOBILENET_SUMMARY } from '@/core/ml/network-summary';
import type { LectureScene } from './lecture-script';
import { K, scene, type Ctx } from './scene-context';

const modelName = (ctx: Ctx) => ctx.f.term('MobileNetV2', 'MobileNet V hai');
/** Hai độ giống chênh ít hơn ngần này thì không nói "giống hơn" (làm tròn hai chữ số có thể trùng nhau). */
export const CLEAR_SIMILARITY_GAP = 0.05;

export function networkScene(ctx: Ctx): LectureScene {
  const { f, input } = ctx;
  const dense = denseParams(input.classNames.length).total;
  const isExpert = input.level === 'expert';
  const model = modelName(ctx);
  return scene(
    ctx,
    'network',
    [
      f.line(`${K}.network.features`, { model, dim: f.count(FEATURE_DIM) }),
      f.line(`${K}.network.frozen`),
      f.line(`${K}.network.head`, { params: f.count(dense), dim: f.count(FEATURE_DIM), classes: f.count(input.classNames.length) }),
      isExpert && f.line(`${K}.network.size`, { model, layers: f.count(MOBILENET_SUMMARY.totalLayers), params: f.count(MOBILENET_SUMMARY.totalParams) }),
      isExpert && f.line(`${K}.network.softmax`),
    ],
    {
      kind: 'network',
      totalLayers: MOBILENET_SUMMARY.totalLayers,
      frozenParams: MOBILENET_SUMMARY.totalParams,
      featureDim: FEATURE_DIM,
      denseParams: dense,
      classNames: input.classNames,
      inputImageId: ctx.featured,
    },
  );
}

/** Ba ảnh để so: hai ảnh đầu của lớp 1 và ảnh đầu của lớp 2 (đều phải có vector). */
function featureTrio(ctx: Ctx): { readonly id: string; readonly classIndex: number; readonly vector: ArrayLike<number> }[] | null {
  const picks = [
    { id: ctx.thumbs[0]?.[0], classIndex: 0 },
    { id: ctx.thumbs[0]?.[1], classIndex: 0 },
    { id: ctx.thumbs[1]?.[0], classIndex: 1 },
  ];
  const out = picks.flatMap((p) => {
    const vector = p.id ? ctx.input.vectors.get(p.id) : undefined;
    return p.id && vector ? [{ id: p.id, classIndex: p.classIndex, vector }] : [];
  });
  return out.length === 3 ? out : null;
}

/** Bước 3: vector đặc trưng thật của ba ảnh và độ giống cosine đo được. */
export function featuresScene(ctx: Ctx): LectureScene | null {
  const { f, input } = ctx;
  const trio = featureTrio(ctx);
  if (!trio) return null;
  const [a1, a2, b1] = trio as [(typeof trio)[number], (typeof trio)[number], (typeof trio)[number]];
  const same = cosineSimilarity(a1.vector, a2.vector);
  const other = cosineSimilarity(a1.vector, b1.vector);
  const names = { a: input.classNames[0] ?? '', b: input.classNames[1] ?? '', same: f.decimal(same, 2), other: f.decimal(other, 2) };
  return scene(
    ctx,
    'features',
    [
      f.line(`${K}.features.lead`, { model: modelName(ctx), dim: f.count(FEATURE_DIM) }),
      same - other >= CLEAR_SIMILARITY_GAP
        ? f.line(`${K}.features.compare`, names)
        : other - same >= CLEAR_SIMILARITY_GAP
          ? f.line(`${K}.features.compareOdd`, names)
          : f.line(`${K}.features.close`, names),
      input.level === 'expert' && f.line(`${K}.features.cosine`),
    ],
    {
      kind: 'features',
      items: trio.map((item) => ({ imageId: item.id, classIndex: item.classIndex, values: Array.from(item.vector) })),
      sameClass: same,
      otherClass: other,
    },
  );
}

/** Từ tỉ lệ này trở lên coi là "gần như mọi ảnh" có ảnh gần nhất cùng lớp. */
const NEAREST_ALL = 0.95;

/** Bước 3: mọi ảnh trên bản đồ 2D (PCA) và tỉ lệ ảnh có "ảnh giống nhất" cùng lớp. */
export function embeddingScene(ctx: Ctx): LectureScene | null {
  const { f, input } = ctx;
  const summary = input.featureSummary;
  if (!summary) return null;
  const onMap = new Set(summary.points.map((p) => p.id));
  const highlights = [ctx.thumbs[0]?.[0], ctx.thumbs[1]?.[0], ctx.thumbs[2]?.[0]].filter((id): id is string => Boolean(id && onMap.has(id)));
  return scene(
    ctx,
    'embedding',
    [
      f.line(`${K}.embedding.lead`, { dim: f.count(FEATURE_DIM) }),
      // Một lớp thì "ảnh giống nhất cùng lớp" luôn đúng: không nói.
      input.classNames.length >= 2 && summary.nearestSameClass !== null && f.line(
          // Gần như mọi ảnh: "cứ 10 ảnh thì khoảng 10 ảnh" nghe gượng, nói thẳng "gần như ảnh nào cũng…".
          summary.nearestSameClass >= NEAREST_ALL ? `${K}.embedding.nearestAll` : `${K}.embedding.nearest`,
          { percent: f.percent(summary.nearestSameClass, 0), tenths: f.tenths(summary.nearestSameClass) },
        ),
      input.level === 'expert' && f.line(`${K}.embedding.pca`, { percent: f.percent(summary.explained[0] + summary.explained[1], 0) }),
    ],
    { kind: 'embedding', classNames: input.classNames, points: summary.points, highlights },
  );
}
