import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { algoPath, lessonPath, PATHS } from '@/app/paths';
import { findLesson } from '@/content/lessons';
import type { PlaygroundAlgo } from './catalog';
import { EXPLAINER_LINKS, type ExplainerLink } from './explainer-links';

interface AlgoExplainerProps {
  readonly algo: PlaygroundAlgo;
}

/** Chữ có **tên nút** in đậm (tên nút trên trang, để học sinh tìm thấy ngay). */
export function RichText({ text }: { readonly text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/);
  return (
    <>
      {parts.map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>))}
    </>
  );
}

function useStringList(key: string): readonly string[] {
  const { t } = useTranslation();
  const value: unknown = t(key, { returnObjects: true });
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

function ExplainerLinkItem({ link }: { readonly link: ExplainerLink }) {
  const { t } = useTranslation();
  if (link.kind === 'algo') return <Link to={algoPath(link.algo)}>{t(`playground.algos.${link.algo}.name`)}</Link>;
  if (link.kind === 'studio') return <Link to={PATHS.studio}>{t('nav.studio')}</Link>;
  const lesson = findLesson(link.lessonId);
  return lesson ? <Link to={lessonPath(lesson.id)}>{lesson.title}</Link> : null;
}

/**
 * Phần giải thích dưới trang thuật toán: là gì, máy làm thế nào, ví dụ đời thường, thí nghiệm trên trang,
 * mạnh/yếu, xem tiếp. Mở sẵn để học sinh và máy tìm kiếm đều đọc được.
 */
export function AlgoExplainer({ algo }: AlgoExplainerProps) {
  const { t } = useTranslation();
  const base = `playground.algos.${algo}.explainer`;
  const how = useStringList(`${base}.how`);
  const tryIt = useStringList(`${base}.tryIt`);
  const strengths = useStringList(`${base}.strengths`);
  const weaknesses = useStringList(`${base}.weaknesses`);
  const subheading = 'font-display text-xl font-semibold';

  return (
    <section aria-labelledby="algo-explainer-title" className="lab-card max-w-3xl space-y-5 p-6 leading-relaxed">
      <h2 id="algo-explainer-title" className="font-display text-2xl font-bold">
        {t(`${base}.title`)}
      </h2>
      <p>{t(`${base}.whatIs`)}</p>

      <h3 className={subheading}>{t('playground.explainer.how')}</h3>
      <ol className="list-decimal space-y-1 pl-6">
        {how.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>

      <h3 className={subheading}>{t('playground.explainer.analogy')}</h3>
      <p>{t(`${base}.analogy`)}</p>

      <h3 className={subheading}>{t('playground.explainer.tryIt')}</h3>
      <ul className="list-disc space-y-1 pl-6">
        {tryIt.map((item) => (
          <li key={item}>
            <RichText text={item} />
          </li>
        ))}
      </ul>

      <h3 className={subheading}>{t('playground.explainer.prosCons')}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        {(
          [
            ['strengths', strengths],
            ['weaknesses', weaknesses],
          ] as const
        ).map(([key, items]) => (
          <div key={key}>
            <p className="font-semibold">{t(`playground.explainer.${key}`)}</p>
            <ul className="list-disc space-y-1 pl-6">
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <h3 className={subheading}>{t('playground.explainer.next')}</h3>
      <p>{t(`${base}.next`)}</p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-primary [&_a]:underline">
        {EXPLAINER_LINKS[algo].map((link) => (
          <li key={link.kind === 'algo' ? link.algo : link.kind === 'lesson' ? link.lessonId : 'studio'}>
            <ExplainerLinkItem link={link} />
          </li>
        ))}
      </ul>
    </section>
  );
}
