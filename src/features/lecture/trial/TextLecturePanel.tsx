import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextData } from '@/core/text/text-model';
import type { TextIssue } from '@/core/text/text-quality';
import type { TextConfig } from '@/storage/schemas/text';
import type { TextModel } from '@/features/studio/text/useTextModel';
import { LecturePanel } from '../LecturePanel';
import type { LectureOptions, LectureSource } from '../lecture-source';
import { useModelCard, useNotes } from '../useImageLecture';
import { buildTrialLecture } from './build-trial-script';
import { textLectureInput } from './text-lecture-input';
import { trialLectureSource } from './trial-source';

export interface TextLectureProps {
  readonly projectId: string;
  readonly projectName: string;
  readonly config: TextConfig;
  readonly data: TextData;
  readonly model: TextModel;
  readonly issues: readonly TextIssue[];
}

/** Dựng kịch bản video từ trang dự án văn bản: nhật ký thí nghiệm, mô hình đang mở, trợ lý soát dữ liệu. */
function useTextLecture({ projectId, projectName, config, data, model, issues }: TextLectureProps, options: LectureOptions): LectureSource {
  const { t, i18n } = useTranslation();
  const notes = useNotes(projectId);
  const modelCard = useModelCard(projectId);
  const problems = useMemo(() => issues.map((issue) => t(`text.quality.${issue.kind}`, issue)), [issues, t]);
  const { level, includeStudentWriting } = options;
  const { current, evaluation } = model;
  const trials = model.trialLog.trials;
  const script = useMemo(() => {
    const state = { projectName, config, data, current, evaluation, trials, problems, notes, modelCard };
    return buildTrialLecture(t, i18n.language, textLectureInput(t, state, { level, includeStudentWriting }));
  }, [t, i18n.language, projectName, config, data, current, evaluation, trials, problems, notes, modelCard, level, includeStudentWriting]);
  return trialLectureSource(t, script);
}

/** Hộp thoại video bài giảng của dự án văn bản. */
export function TextLecturePanel({ onClose, ...props }: TextLectureProps & { readonly onClose: () => void }) {
  // Là một hook: LecturePanel gọi đúng một lần mỗi lần vẽ, không bao giờ gọi có điều kiện.
  const useLecture = (options: LectureOptions) => useTextLecture(props, options);
  return <LecturePanel projectId={props.projectId} projectName={props.projectName} classNames={props.data.classNames} useLecture={useLecture} onClose={onClose} />;
}
