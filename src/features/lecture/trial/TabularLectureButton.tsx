import { lazy } from 'react';
import { LectureButton } from '../LectureButton';
import type { TabularLectureProps } from './TabularLecturePanel';

const TabularLecturePanel = lazy(() => import('./TabularLecturePanel').then((m) => ({ default: m.TabularLecturePanel })));

/** Nút "Video bài giảng" của dự án bảng số: bật khi nhật ký thí nghiệm có ít nhất một lần chạy. */
export function TabularLectureButton(props: TabularLectureProps) {
  return <LectureButton hasRun={props.model.trialLog.trials.length > 0} renderPanel={(onClose) => <TabularLecturePanel {...props} onClose={onClose} />} />;
}
