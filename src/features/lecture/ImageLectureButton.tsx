import { lazy } from 'react';
import type { ClassRecord, SampleRecord } from '@/storage/db';
import { useImageLabContext } from '@/features/studio/image/lab/ImageLabContext';
import { LectureButton } from './LectureButton';

const ImageLecturePanel = lazy(() => import('./ImageLecturePanel').then((m) => ({ default: m.ImageLecturePanel })));

interface ImageLectureButtonProps {
  readonly projectId: string;
  readonly projectName: string;
  readonly classes: readonly ClassRecord[];
  readonly samples: readonly SampleRecord[];
}

/** Nút "Video bài giảng" của dự án ảnh: bật khi nhật ký huấn luyện có ít nhất một lần chạy. */
export function ImageLectureButton({ projectId, projectName, classes, samples }: ImageLectureButtonProps) {
  const lab = useImageLabContext();
  return (
    <LectureButton
      hasRun={lab.experiments.runs.length > 0}
      renderPanel={(onClose) => <ImageLecturePanel projectId={projectId} projectName={projectName} classes={classes} samples={samples} onClose={onClose} />}
    />
  );
}
