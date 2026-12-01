import { trainSoftmax, type LabeledVectors, type TrainOptions } from '@/core/ml/softmax-regression';
import { replayBatch } from '@/core/ml/train-step';
import { camEvidence, learningStepEvidence, pickCamTarget, prototypeIds } from './model-evidence';

/** Hai lớp tách rõ trên 4 chiều (ảnh i của lớp c nổi ở chiều c). */
function data(): { train: LabeledVectors; ids: string[] } {
  const xs: Float32Array[] = [];
  const ys: number[] = [];
  const ids: string[] = [];
  for (let c = 0; c < 2; c++) {
    for (let i = 0; i < 6; i++) {
      const v = new Float32Array(4);
      v[c] = 1 + i * 0.1;
      v[2 + c] = 0.2 * i;
      xs.push(v);
      ys.push(c);
      ids.push(`c${c}-${i}`);
    }
  }
  return { train: { xs, ys }, ids };
}

const options: TrainOptions = { epochs: 5, learningRate: 0.05, batchSize: 4, seed: 7 };

describe('learningStepEvidence', () => {
  test('đúng ảnh đầu của lô đầu (cùng seed), xác suất trước / sau là phân phối hợp lệ', () => {
    const { train, ids } = data();
    const step = learningStepEvidence(train, ids, options)!;
    const replay = replayBatch(train, null, options, { epoch: 1, batch: 0 });
    expect(step.imageId).toBe(ids[replay.indices[0]!]);
    expect(step.batchSize).toBe(4);
    for (const p of [step.before, step.after]) {
      expect(p.reduce((s, x) => s + x, 0)).toBeCloseTo(1, 9);
    }
    expect(step.lossBefore).toBeCloseTo(-Math.log(step.before[step.label]!), 9);
    expect(step.lossAfter).toBeCloseTo(-Math.log(step.after[step.label]!), 9);
  });

  test('không có ảnh Huấn luyện thì không có bước học', () => {
    expect(learningStepEvidence({ xs: [], ys: [] }, [], options)).toBeNull();
  });
});

describe('prototypeIds', () => {
  test('mỗi lớp chỉ lấy ảnh của chính lớp đó, điểm cao nhất trước', () => {
    const { train, ids } = data();
    const params = [...trainSoftmax(train, null, options)].at(-1)!.params;
    const protos = prototypeIds(params, train, ids, 2);
    expect(protos).toHaveLength(2);
    expect(protos[0]!.every((id) => id.startsWith('c0-'))).toBe(true);
    expect(protos[1]!.every((id) => id.startsWith('c1-'))).toBe(true);
    // Ảnh nổi mạnh nhất ở chiều của lớp có điểm cao nhất.
    expect(protos[0]![0]).toBe('c0-5');
  });
});

describe('pickCamTarget', () => {
  test('ưu tiên ảnh sai mà máy tin nhất; không có ảnh sai thì ảnh đúng tin nhất', () => {
    const items = [
      { id: 'a', actual: 0, predicted: 0, confidence: 0.99 },
      { id: 'b', actual: 0, predicted: 1, confidence: 0.7 },
      { id: 'c', actual: 1, predicted: 0, confidence: 0.9 },
    ];
    expect(pickCamTarget(items)?.id).toBe('c');
    expect(pickCamTarget(items.slice(0, 1))?.id).toBe('a');
    expect(pickCamTarget([])).toBeNull();
  });
});

describe('camEvidence', () => {
  test('bản đồ 2 × 2 tính theo trọng số lớp máy đoán', () => {
    const params = { numClasses: 2, dim: 2, weights: Float32Array.from([1, 0, 0, 2]), bias: Float32Array.from([0, 0]) };
    const spatial = Float32Array.from([1, 1, 0, 3, 2, 0, 0, 0]);
    const cam = camEvidence({ id: 'x', actual: 0, predicted: 1, confidence: 0.8 }, spatial, { height: 2, width: 2, channels: 2 }, params);
    expect(cam).toEqual({ imageId: 'x', actual: 0, predicted: 1, confidence: 0.8, map: [2, 6, 0, 0], side: 2 });
  });
});
