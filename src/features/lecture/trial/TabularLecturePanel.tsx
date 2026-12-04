import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { ParsedTable } from '@/core/tabular/csv';
import type { PreparedData } from '@/core/tabular/prepare';
import type { TabularIssue } from '@/core/tabular/quality';
import type { TabularConfig } from '@/storage/schemas/tabular';
import type { TabularModel } from '@/features/studio/tabular/useTabularModel';
import { LecturePanel } from '../LecturePanel';
import { NO_LECTURE_IMAGES, type LectureOptions, type LectureSource } from '../lecture-source';
import { useModelCard, useNotes } from '../useImageLecture';
import { buildTrialLecture } from './build-trial-script';
import { tabularLectureInput } from './tabular-lecture-input';

export interface TabularLectureProps {
  readonly projectId: string;
  readonly projectName: string;
  readonly table: ParsedTable;
  readonly config: TabularConfig;
  readonly data: PreparedData;
  readonly model: TabularModel;
  readonly issues: readonly TabularIssue[];
}

/** Dựng kịch bản video từ trang dự án bảng số: nhật ký thí nghiệm, mô hình đang mở, trợ lý soát dữ liệu. */
function useTabularLecture({ projectId, projectName, table, config, data, model, issues }: TabularLectureProps, options: LectureOptions): LectureSource {
  const { t, i18n } = useTranslation();
  const notes = useNotes(projectId);
  const modelCard = useModelCard(projectId);
  const problems = useMemo(() => issues.map((issue) => t(`tabular.quality.${issue.kind}`, issue)), [issues, t]);
  const { level, includeStudentWriting } = options;
  const { current, evaluation } = model;
  const trials = model.trialLog.trials;
  const script = useMemo(() => {
    const state = { projectName, table, config, data, current, evaluation, trials, problems, notes, modelCard };
    return buildTrialLecture(t, i18n.language, tabularLectureInput(t, i18n.language, state, { level, includeStudentWriting }));
  }, [t, i18n.language, projectName, table, config, data, current, evaluation, trials, problems, notes, modelCard, level, includeStudentWriting]);
  const hasEvaluation = script?.scenes.some((s) => s.visual.kind === 'evaluation' || s.visual.kind === 'regression') ?? false;
  return {
    script,
    images: NO_LECTURE_IMAGES,
    imagesPhase: 'ready',
    isBusy: false,
    notices: hasEvaluation ? [] : [{ text: t('lecture.panel.noEvaluation'), tone: 'muted' }],
  };
}

/** Hộp thoại video bài giảng của dự án bảng số. */
export function TabularLecturePanel({ onClose, ...props }: TabularLectureProps & { readonly onClose: () => void }) {
  // Là một hook: LecturePanel gọi đúng một lần mỗi lần vẽ, không bao giờ gọi có điều kiện.
  const useLecture = (options: LectureOptions) => useTabularLecture(props, options);
  const classNames = props.data.task === 'classification' ? props.data.classNames : [props.data.target];
  return <LecturePanel projectId={props.projectId} projectName={props.projectName} classNames={classNames} useLecture={useLecture} onClose={onClose} />;
}
