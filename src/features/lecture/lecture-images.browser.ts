import type { SampleRecord, StoredImage } from '@/storage/db';
import { blurFacesOnCanvas } from '@/features/studio/image/face-blur.browser';
import { createSquareCanvas } from '@/features/studio/image/image-codec.browser';
import type { LectureImageAsset } from './render/paint-env';

/** Bộ nhớ đệm theo từng ảnh: mở lại bảng video hay đổi lựa chọn không phải làm mờ lại. */
const cache = new Map<string, LectureImageAsset>();
const CACHE_LIMIT = 300;

export class LectureImagesCancelled extends Error {
  constructor() {
    super('Đã đóng bảng video');
    this.name = 'LectureImagesCancelled';
  }
}

async function blurredAsset(image: StoredImage): Promise<LectureImageAsset> {
  const bitmap = await createImageBitmap(new Blob([image.bytes], { type: image.mime }));
  try {
    const { canvas, ctx } = createSquareCanvas();
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    // Video có thể được chia sẻ: LUÔN làm mờ khuôn mặt, kể cả khi dự án tắt làm mờ lúc chụp.
    await blurFacesOnCanvas(ctx);
    // Giá trị điểm ảnh đọc từ chính ảnh đã làm mờ (đúng thứ hiện trên video).
    const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    return { source: canvas, rgba, size: canvas.width };
  } finally {
    bitmap.close();
  }
}

/**
 * Tải các ảnh thật mà kịch bản dùng (theo id mẫu), đã làm mờ khuôn mặt.
 * Lỗi ở bất kỳ ảnh nào thì ném ra: người gọi phải bỏ hết ảnh chứ không được dùng ảnh chưa làm mờ.
 */
export async function loadLectureImages(
  samples: readonly SampleRecord[],
  ids: readonly string[],
  isCancelled: () => boolean = () => false,
): Promise<Map<string, LectureImageAsset>> {
  const byId = new Map(samples.map((s) => [s.id, s]));
  const result = new Map<string, LectureImageAsset>();
  for (const id of ids) {
    if (isCancelled()) throw new LectureImagesCancelled();
    const sample = byId.get(id);
    if (!sample) continue;
    const cached = cache.get(id);
    const asset = cached ?? (await blurredAsset(sample.image));
    if (!cached) {
      if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value ?? '');
      cache.set(id, asset);
    }
    result.set(id, asset);
  }
  return result;
}
