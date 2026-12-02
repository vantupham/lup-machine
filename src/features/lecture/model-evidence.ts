/**
 * Bằng chứng từ mô hình thật cho Bước 4–5 của video: một bước học phát lại đúng seed, ảnh tiêu biểu
 * mỗi lớp theo trọng số cuối, ảnh để vẽ CAM. Hàm thuần: chỉ tính, không tải gì.
 */
import type { ScoredItem } from '@/core/ml/findings';
import { classActivationMap, type SpatialShape } from '@/core/ml/explain';
import type { LabeledVectors, SoftmaxParams, TrainOptions } from '@/core/ml/softmax-regression';
import { explainSample, replayBatch } from '@/core/ml/train-step';
import { topScoring } from '@/core/ml/weight-stats';
import { PROTOTYPES_PER_CLASS, type CamEvidence, type LearningStepEvidence } from './image-lecture-types';

/**
 * Một bước học thật: lô đầu tiên của epoch 1 (cùng seed với lần chạy), ảnh đầu tiên trong lô.
 * Giả định: thứ tự ảnh Huấn luyện hiện tại trùng lúc chạy (kho dữ liệu trả ảnh theo thứ tự thêm vào, cố định;
 * dấu vân tay dữ liệu đã khớp nên tập ảnh không đổi). Đây cũng là giả định của "Chạy lại" trong Studio.
 */
export function learningStepEvidence(train: LabeledVectors, trainIds: readonly string[], options: TrainOptions): LearningStepEvidence | null {
  if (train.xs.length === 0 || options.epochs < 1) return null;
  const replay = replayBatch(train, null, options, { epoch: 1, batch: 0 });
  const step = explainSample(train, replay, 0);
  const imageId = trainIds[replay.indices[0] ?? -1];
  if (!imageId) return null;
  return {
    imageId,
    label: step.label,
    before: Array.from(step.proba),
    after: Array.from(step.probaAfter),
    lossBefore: step.loss,
    lossAfter: step.lossAfter,
    batchSize: replay.indices.length,
  };
}

/** Mỗi lớp: các ảnh Huấn luyện của CHÍNH lớp đó có điểm (logit) cao nhất cho lớp đó theo trọng số cuối. */
export function prototypeIds(params: SoftmaxParams, train: LabeledVectors, trainIds: readonly string[], count = PROTOTYPES_PER_CLASS): string[][] {
  return Array.from({ length: params.numClasses }, (_, k) => {
    const members = train.xs.flatMap((x, i) => (train.ys[i] === k ? [{ x, id: trainIds[i] }] : []));
    return topScoring(params, members.map((m) => m.x), k, count).flatMap(({ index }) => {
      const id = members[index]?.id;
      return id ? [id] : [];
    });
  });
}

/** "Ảnh mới" cho Bước 6: ảnh Kiểm tra máy đoán đúng và tin nhất; không có ảnh đúng thì ảnh máy tin nhất. */
export function pickNewImage(items: readonly ScoredItem[]): ScoredItem | null {
  const byConfidence = [...items].sort((a, b) => b.confidence - a.confidence || a.id.localeCompare(b.id));
  return byConfidence.find((item) => item.actual === item.predicted) ?? byConfidence[0] ?? null;
}

/** Ảnh để vẽ CAM: ảnh đoán sai mà máy tin nhất; không sai ảnh nào thì ảnh đúng máy tin nhất. */
export function pickCamTarget(items: readonly ScoredItem[]): ScoredItem | null {
  const byConfidence = [...items].sort((a, b) => b.confidence - a.confidence || a.id.localeCompare(b.id));
  return byConfidence.find((item) => item.actual !== item.predicted) ?? byConfidence[0] ?? null;
}

/** CAM của lớp máy đoán trên một ảnh (kích hoạt không gian thật của MobileNetV2). */
export function camEvidence(target: ScoredItem, spatial: ArrayLike<number>, shape: SpatialShape, params: SoftmaxParams): CamEvidence {
  const map = classActivationMap(spatial, shape, params, target.predicted);
  return {
    imageId: target.id,
    actual: target.actual,
    predicted: target.predicted,
    confidence: target.confidence,
    map: Array.from(map),
    side: shape.width,
  };
}
