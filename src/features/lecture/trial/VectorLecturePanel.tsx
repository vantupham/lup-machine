import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { VectorData } from '@/core/ml/vector-classifier';
import type { VectorModel } from '@/features/studio/quick/useVectorModel';
import { LecturePanel } from '../LecturePanel';
import type { LectureOptions, LectureSource } from '../lecture-source';
import { useModelCard, useNotes } from '../useImageLecture';
import { buildTrialLecture } from './build-trial-script';
import { trialLectureSource } from './trial-source';
import { vectorLectureInput, type VectorDescriber } from './vector-lecture-input';

export interface VectorLectureProps {
  readonly projectId: string;
  readonly projectName: string;
  readonly data: VectorData;
  readonly lab: VectorModel;
  /** Lời nhắc của trợ lý soát dữ liệu, đã dịch. */
  readonly problems: readonly string[];
  /** Cách đọc các con số của loại dự án; phải giữ nguyên giữa các lần vẽ (hàm cấp module hoặc useCallback). */
  readonly describe: (t: TFunction) => VectorDescriber;
}

/** Dựng kịch bản video từ trang dự án âm thanh / tư thế: nhật ký thí nghiệm, mô hình đang mở, trợ lý soát dữ liệu. */
function useVectorLecture({ projectId, projectName, data, lab, problems, describe }: VectorLectureProps, options: LectureOptions): LectureSource {
  const { t, i18n } = useTranslation();
  const notes = useNotes(projectId);
  const modelCard = useModelCard(projectId);
  const { level, includeStudentWriting } = options;
  const { settings, current, evaluation } = lab;
  const trials = lab.trial.log.trials;
  const describer = useMemo(() => describe(t), [describe, t]);
  const script = useMemo(() => {
    const state = { projectName, data, settings, current, evaluation, trials, problems, notes, modelCard };
    return buildTrialLecture(t, i18n.language, vectorLectureInput(t, state, describer, { level, includeStudentWriting }));
  }, [t, i18n.language, describer, projectName, data, settings, current, evaluation, trials, problems, notes, modelCard, level, includeStudentWriting]);
  return trialLectureSource(t, script);
}

/** Hộp thoại video bài giảng của dự án âm thanh / tư thế. */
export function VectorLecturePanel({ onClose, ...props }: VectorLectureProps & { readonly onClose: () => void }) {
  // Là một hook: LecturePanel gọi đúng một lần mỗi lần vẽ, không bao giờ gọi có điều kiện.
  const useLecture = (options: LectureOptions) => useVectorLecture(props, options);
  return <LecturePanel projectId={props.projectId} projectName={props.projectName} classNames={props.data.classNames} useLecture={useLecture} onClose={onClose} />;
}
