import { useEffect, useMemo, useRef, useState } from 'react';
import type { ScoredItem } from '@/core/ml/findings';
import { SPATIAL_SHAPE } from '@/core/ml/feature-model';
import type { SoftmaxParams } from '@/core/ml/softmax-regression';
import type { SampleRecord } from '@/storage/db';
import { decodeStoredImage } from '@/features/studio/image/image-codec.browser';
import { loadFeatureExtractor } from '@/features/studio/image/feature-loader.browser';
import type { CamEvidence } from './image-lecture-types';
import { camEvidence, pickCamTarget } from './model-evidence';

export type CamPhase = 'loading' | 'ready' | 'error';

interface Computed {
  readonly targetId: string;
  /** Trọng số dùng để tính: huấn luyện lại (trọng số mới) thì CAM cũ không còn đúng. */
  readonly params: SoftmaxParams;
  readonly phase: 'ready' | 'error';
  readonly cam: CamEvidence | null;
}

/**
 * CAM thật cho video: chọn ảnh Kiểm tra (sai mà máy tin nhất), tính kích hoạt 7 × 7 × 1280 bằng MobileNetV2
 * rồi nhân với trọng số lớp máy đoán.
 */
export function useLectureCam(samples: readonly SampleRecord[], items: readonly ScoredItem[] | null, params: SoftmaxParams | null) {
  const target = useMemo(() => (items ? pickCamTarget(items) : null), [items]);
  const targetId = target?.id ?? null;
  const sample = useMemo(() => (targetId ? (samples.find((s) => s.id === targetId) ?? null) : null), [samples, targetId]);
  const [computed, setComputed] = useState<Computed | null>(null);
  // Dự đoán được tính lại (đối tượng mới, cùng nội dung) không làm chạy lại MobileNet: chỉ ảnh / trọng số đổi mới tính lại.
  const latestTarget = useRef(target);
  useEffect(() => {
    latestTarget.current = target;
  }, [target]);

  useEffect(() => {
    const target = latestTarget.current;
    if (!target || !sample || !params) return;
    let isActive = true;
    (async () => {
      const [extractor, image] = await Promise.all([loadFeatureExtractor(), decodeStoredImage(sample.image)]);
      const [spatial] = await extractor.extractSpatial([image]);
      if (!spatial) throw new Error('Không tính được kích hoạt của ảnh');
      return camEvidence(target, spatial, SPATIAL_SHAPE, params);
    })().then(
      (cam) => isActive && setComputed({ targetId: target.id, params, phase: 'ready', cam }),
      (error: unknown) => {
        console.error('Không tính được bản đồ CAM cho video', error);
        if (isActive) setComputed({ targetId: target.id, params, phase: 'error', cam: null });
      },
    );
    return () => {
      isActive = false;
    };
  }, [targetId, sample, params]);

  if (!target || !sample || !params) return { phase: 'ready' as CamPhase, cam: null };
  const isCurrent = computed?.targetId === target.id && computed.params === params;
  return { phase: (isCurrent ? computed.phase : 'loading') as CamPhase, cam: isCurrent ? computed.cam : null };
}
