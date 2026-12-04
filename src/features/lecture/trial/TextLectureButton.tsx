import { lazy } from 'react';
import { LectureButton } from '../LectureButton';
import type { TextLectureProps } from './TextLecturePanel';

const TextLecturePanel = lazy(() => import('./TextLecturePanel').then((m) => ({ default: m.TextLecturePanel })));

/** Nút "Video bài giảng" của dự án văn bản: bật khi nhật ký thí nghiệm có ít nhất một lần chạy. */
export function TextLectureButton(props: TextLectureProps) {
  return <LectureButton hasRun={props.model.trialLog.trials.length > 0} renderPanel={(onClose) => <TextLecturePanel {...props} onClose={onClose} />} />;
}
