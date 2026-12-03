import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { findLesson } from '@/content/lessons';
import type { InternalLinkTarget } from './internal-link-target';
import { algoPath, lessonPath, PATHS } from './paths';

export { internalLinkKey, type InternalLinkTarget } from './internal-link-target';

export function InternalLink({ target }: { readonly target: InternalLinkTarget }) {
  const { t } = useTranslation();
  if (target.kind === 'algo') return <Link to={algoPath(target.algo)}>{t(`playground.algos.${target.algo}.name`)}</Link>;
  if (target.kind === 'studio') return <Link to={PATHS.studio}>{t('nav.studio')}</Link>;
  const lesson = findLesson(target.lessonId);
  return lesson ? <Link to={lessonPath(lesson.id)}>{lesson.title}</Link> : null;
}
