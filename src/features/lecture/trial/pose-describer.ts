/** Cách đọc các con số của một tư thế: tọa độ (ngang, dọc) của từng khớp, đã đặt gốc và đơn vị đo theo cơ thể / bàn tay. */
import type { TFunction } from 'i18next';
import { BODY_EDGES, HAND_EDGES } from '@/core/pose/detectors';
import { keypointNames, type PoseKind } from '@/core/pose/features';
import type { VectorDescriber } from './vector-lecture-input';

/** Khớp hiện ở cảnh "Mẫu thành dãy số": cổ tay, khuỷu tay và mũi (cơ thể); đầu năm ngón (bàn tay). */
const SHOWN_JOINTS: Record<PoseKind, readonly number[]> = { body: [9, 10, 7, 8, 0], hand: [4, 8, 12, 16, 20] };

/** Gốc tọa độ của bàn tay là cổ tay (khớp 0), nên (0, 0) ở đó là thật; ở chỗ khác (0, 0) nghĩa là không thấy rõ. */
function isSeen(kind: PoseKind, joint: number, x: number, y: number): boolean {
  return (kind === 'hand' && joint === 0) || x !== 0 || y !== 0;
}

export function poseDescriber(t: TFunction, kind: PoseKind): VectorDescriber {
  const names = keypointNames(kind).map((name) => t(`pose.joints.${name}`));
  return {
    subject: 'pose',
    figure: (raw) => ({
      type: 'skeleton',
      points: names.map((_, j) => {
        const x = raw[2 * j] ?? 0;
        const y = raw[2 * j + 1] ?? 0;
        return isSeen(kind, j, x, y) ? { x, y } : null;
      }),
      edges: kind === 'body' ? BODY_EDGES : HAND_EDGES,
    }),
    cellLabel: (j) => t('lecture.trial.poseCell', { joint: names[Math.floor(j / 2)] ?? '', axis: t(j % 2 === 0 ? 'lecture.trial.poseAxis.x' : 'lecture.trial.poseAxis.y') }),
    vectorCells: SHOWN_JOINTS[kind].flatMap((j) => [2 * j, 2 * j + 1]),
    groups: names.map((label, j) => ({ label, indices: [2 * j, 2 * j + 1] })),
  };
}
