import type { ClassRecord, SampleRecord } from '@/storage/db';
import type { LectureOptions } from './lecture-source';
import { LecturePanel } from './LecturePanel';
import { useImageLecture } from './useImageLecture';

interface ImageLecturePanelProps {
  readonly projectId: string;
  readonly projectName: string;
  readonly classes: readonly ClassRecord[];
  readonly samples: readonly SampleRecord[];
  readonly onClose: () => void;
}

/** Hộp thoại video của dự án ảnh: kịch bản dựng từ mô hình đang mở, nhật ký epoch và soi kỹ dữ liệu. */
export function ImageLecturePanel({ projectId, projectName, classes, samples, onClose }: ImageLecturePanelProps) {
  // Là một hook: LecturePanel gọi đúng một lần mỗi lần vẽ, không bao giờ gọi có điều kiện.
  const useLecture = (options: LectureOptions) => useImageLecture(projectId, projectName, classes, samples, options);
  return <LecturePanel projectId={projectId} projectName={projectName} classNames={classes.map((c) => c.name)} useLecture={useLecture} onClose={onClose} />;
}
