import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotebook } from '@/features/notebook/NotebookContext';
import { Check, Lightbulb, Target } from '@/ui/icons';
import { useModeStore } from '@/ui/mode-store';
import { TermText } from '@/ui/term/TermText';
import type { StepKey } from './StepBar';

/**
 * Thẻ mở đầu một bước: bước này để làm gì, giống việc gì quen thuộc (chỉ ở Khám phá)
 * và khi nào thì xong. Loại dự án đọc từ sổ tay của trang; ngoài trang dự án thì không hiện.
 */
export function StepIntro({ step }: { readonly step: StepKey }) {
  const { t } = useTranslation();
  const notebook = useNotebook();
  const isExplore = useModeStore((s) => s.mode === 'explore');
  if (!notebook) return null;
  const base = `stepIntro.${notebook.projectType}.${step}`;

  return (
    <dl className="grid max-w-3xl gap-1.5 rounded border border-rule bg-surface p-3 text-sm" data-testid={`step-intro-${step}`}>
      <Row icon={<Target />} label={t('stepIntro.labels.purpose')} text={t(`${base}.purpose`)} />
      {isExplore && <Row icon={<Lightbulb />} label={t('stepIntro.labels.analogy')} text={t(`stepIntro.analogy.${step}`)} />}
      <Row icon={<Check />} label={t('stepIntro.labels.done')} text={t(`${base}.done`)} />
    </dl>
  );
}

function Row({ icon, label, text }: { readonly icon: ReactNode; readonly label: string; readonly text: string }) {
  return (
    <div className="flex gap-2">
      <dt className="flex shrink-0 items-center gap-1.5 font-semibold text-ink">
        <span aria-hidden="true" className="text-primary">{icon}</span>
        {label}:
      </dt>
      <dd className="text-muted">
        <TermText text={text} />
      </dd>
    </div>
  );
}
