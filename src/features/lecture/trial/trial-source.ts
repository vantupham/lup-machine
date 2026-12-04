import type { TFunction } from 'i18next';
import type { LectureScript } from '../lecture-script';
import { NO_LECTURE_IMAGES, type LectureSource } from '../lecture-source';

/** Nguồn cho hộp thoại video của dự án huấn luyện tức thì: không có ảnh, không còn gì phải tính thêm. */
export function trialLectureSource(t: TFunction, script: LectureScript | null): LectureSource {
  const hasEvaluation = script?.scenes.some((s) => s.visual.kind === 'evaluation' || s.visual.kind === 'regression') ?? false;
  return {
    script,
    images: NO_LECTURE_IMAGES,
    imagesPhase: 'ready',
    isBusy: false,
    notices: hasEvaluation ? [] : [{ text: t('lecture.panel.noEvaluation'), tone: 'muted' }],
  };
}
