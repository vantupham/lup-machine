import { lazy } from 'react';
import { LectureButton } from '../LectureButton';
import type { VectorLectureProps } from './VectorLecturePanel';

const VectorLecturePanel = lazy(() => import('./VectorLecturePanel').then((m) => ({ default: m.VectorLecturePanel })));

/** Nút "Video bài giảng" của dự án âm thanh / tư thế: bật khi nhật ký thí nghiệm có ít nhất một lần chạy. */
export function VectorLectureButton(props: VectorLectureProps) {
  return <LectureButton hasRun={props.lab.trial.log.trials.length > 0} renderPanel={(onClose) => <VectorLecturePanel {...props} onClose={onClose} />} />;
}
