import { useEffect, useState } from 'react';
import { MODEL_INPUT_SIZE } from '@/core/image/preprocess';
import { computeLogits, softmax, type SoftmaxParams } from '@/core/ml/softmax-regression';
import { loadFeatureExtractor } from '@/features/studio/image/feature-loader.browser';
import { ODD_IMAGE_GRAY, type ImageLectureInput } from './image-lecture-types';

export type OddImagePhase = 'loading' | 'ready' | 'error';

interface Computed {
  readonly params: SoftmaxParams;
  readonly phase: 'ready' | 'error';
  /**
   * Kết quả giữ nguyên MỘT đối tượng trong state: trả đối tượng mới mỗi lần render sẽ làm kịch bản,
   * mốc thời gian và phần trộn giọng tính lại liên tục (vòng render không dừng).
   */
  readonly oddImage: ImageLectureInput['oddImage'];
}

/** Ảnh lạ cho Bước 6: 224 × 224 điểm, mọi điểm cùng một độ xám (không thuộc lớp nào). */
export function grayImage(gray = ODD_IMAGE_GRAY, size = MODEL_INPUT_SIZE): { data: Uint8ClampedArray; width: number; height: number } {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = gray;
    data[i + 1] = gray;
    data[i + 2] = gray;
    data[i + 3] = 255;
  }
  return { data, width: size, height: size };
}

/** Đo thật: ảnh xám → MobileNetV2 → trọng số cuối → xác suất từng lớp. Tính lại khi trọng số đổi. */
export function useOddImage(params: SoftmaxParams | null) {
  const [computed, setComputed] = useState<Computed | null>(null);
  useEffect(() => {
    if (!params) return;
    let isActive = true;
    (async () => {
      const extractor = await loadFeatureExtractor();
      const [vector] = await extractor.extract([grayImage()]);
      if (!vector) throw new Error('Không tính được đặc trưng của ảnh xám');
      return Array.from(softmax(computeLogits(params, vector)));
    })().then(
      (probabilities) => isActive && setComputed({ params, phase: 'ready', oddImage: { gray: ODD_IMAGE_GRAY, probabilities } }),
      (error: unknown) => {
        console.error('Không tính được ảnh lạ cho video', error);
        if (isActive) setComputed({ params, phase: 'error', oddImage: null });
      },
    );
    return () => {
      isActive = false;
    };
  }, [params]);

  if (!params) return { phase: 'ready' as OddImagePhase, oddImage: null };
  const isCurrent = computed?.params === params;
  return { phase: (isCurrent ? computed.phase : 'loading') as OddImagePhase, oddImage: isCurrent ? computed.oddImage : null };
}
