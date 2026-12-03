import { useTranslation } from 'react-i18next';
import type { ClassRecord, Split, StoredImage } from '@/storage/db';
import { MAX_SAMPLES_PER_CLASS } from '@/storage/repositories/dataset-repository';
import { useDatasetRepository } from '@/storage/repository-context';
import { getErrorMessage } from '@/ui/error-message';
import { planUpload, type ImageFileError } from './image-file';
import { fileToStoredImage } from './image-codec.browser';
import { FaceBlurError } from './face-blur-error';
import { faceBlurSummary } from './face-blur-message';
import { isFaceDetectorReady } from './face-blur.browser';
import type { PendingSamples } from './pending-samples';
import { createPaintThrottle, nextPaint } from '@/ui/next-paint';

type RejectReason = ImageFileError | 'too-many' | 'decode' | 'blur';
/** Nhường cho trình duyệt vẽ lại tiến độ ít nhất sau mỗi chừng này mili giây xử lý. */
const PAINT_EVERY_MS = 100;

type Notify = (text: string, kind: 'info' | 'error') => void;

interface ImageUploadOptions {
  readonly projectId: string;
  readonly notify: Notify;
  readonly reload: () => Promise<void>;
  readonly blurFaces: boolean;
  /** Báo việc đang chạy nền (null khi xong HẲN: ảnh đã lưu và đã hiện ra). */
  readonly onPending: (pending: PendingSamples | null) => void;
}

/** Xử lý tải nhiều ảnh: kiểm tra → chuyển về 224×224 → lưu theo lô; báo tệp bị bỏ qua và lý do. */
export function useImageUpload({ projectId, notify, reload, blurFaces, onPending }: ImageUploadOptions) {
  const { t } = useTranslation();
  const dataset = useDatasetRepository();

  const upload = async (cls: ClassRecord, files: File[], split: Split, existing: number) => {
    try {
      await uploadAll(cls, files, split, existing);
    } finally {
      onPending(null);
    }
  };

  const uploadAll = async (cls: ClassRecord, files: File[], split: Split, existing: number) => {
    const room = Math.max(0, MAX_SAMPLES_PER_CLASS - existing);
    const plan = planUpload(files);
    const reasons: RejectReason[] = plan.rejected.map((r) => r.reason);
    const toProcess = plan.accepted.slice(0, room);
    reasons.push(...plan.accepted.slice(room).map((): RejectReason => 'too-many'));

    const images: StoredImage[] = [];
    let faces = 0;
    const report = (phase: PendingSamples['phase'], done: number) =>
      onPending({ classId: cls.id, className: cls.name, phase, done, total: toProcess.length });
    report(blurFaces && !isFaceDetectorReady() ? 'loading-model' : 'processing', 0);
    const letPaint = createPaintThrottle(PAINT_EVERY_MS);
    for (const [i, file] of toProcess.entries()) {
      // Để trình duyệt vẽ thông báo trước (và cập nhật tiến độ giữa các ảnh) rồi mới làm việc nặng trên luồng chính.
      await letPaint();
      try {
        images.push(await fileToStoredImage(file, { blurFaces, onFaces: (n) => (faces += n) }));
      } catch (error: unknown) {
        reasons.push(error instanceof FaceBlurError ? 'blur' : 'decode');
      }
      report('processing', i + 1);
    }
    if (images.length > 0) {
      onPending({ classId: cls.id, className: cls.name, phase: 'saving', done: 0, total: images.length });
      await nextPaint();
    }

    try {
      if (images.length > 0) {
        await dataset.addSamples(images.map((image) => ({ projectId, classId: cls.id, split, source: 'upload' as const, image })));
      }
      const blurNote = blurFaces ? faceBlurSummary(t, faces, images.length) : '';
      notify([summarize(images.length, cls.name, split, reasons), blurNote].filter(Boolean).join(' '), reasons.length > 0 && images.length === 0 ? 'error' : 'info');
    } catch (error: unknown) {
      notify(t('project.data.actionError', { message: getErrorMessage(error) }), 'error');
    } finally {
      await reload();
    }
  };

  const summarize = (added: number, name: string, split: Split, reasons: readonly RejectReason[]) => {
    const parts = added > 0 ? [t('project.upload.added', { count: added, name, split: t(`project.class.${split}`) })] : [];
    if (reasons.length > 0) {
      const unique = [...new Set(reasons)].map((r) => t(`project.upload.reasons.${r}`)).join(', ');
      parts.push(t('project.upload.skipped', { count: reasons.length, reasons: unique }));
    }
    return parts.join(' ');
  };

  return { upload };
}
