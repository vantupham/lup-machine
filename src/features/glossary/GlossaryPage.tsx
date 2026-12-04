import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { InternalLink, internalLinkKey } from '@/app/InternalLink';
import { GLOSSARY_GROUPS, TERM_ANCHORS, TERM_LINKS } from './glossary-catalog';
import { PageShareButton } from '@/app/share/ShareButton';

/** Cuộn tới neo (#…) khi mở trang từ liên kết có neo: React Router không tự làm việc này. */
export function useScrollToHash(): void {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
  }, [hash]);
}

/** Trang Thuật ngữ: mọi thuật ngữ của ứng dụng theo nhóm, mỗi thuật ngữ có neo riêng và "Gặp ở đâu". */
export function GlossaryPage() {
  const { t } = useTranslation();
  useScrollToHash();

  return (
    <div className="space-y-10">
      <header className="max-w-3xl space-y-2">
        <h1 className="font-display text-4xl font-bold">{t('glossaryPage.title')}</h1>
        <p className="text-lg text-muted">{t('glossaryPage.lead')}</p>
        <p className="text-sm text-muted">{t('glossaryPage.hint')}</p>
        <PageShareButton />
      </header>
      {GLOSSARY_GROUPS.map((group) => (
        <section key={group.id} aria-labelledby={`nhom-${group.id}`} className="max-w-3xl space-y-4">
          <h2 id={`nhom-${group.id}`} className="font-display text-2xl font-bold">
            {t(`glossaryPage.groups.${group.id}`)}
          </h2>
          <dl className="space-y-4">
            {group.terms.map((term) => (
              <div key={term} id={TERM_ANCHORS[term]} className="lab-card scroll-mt-24 p-4">
                <dt className="font-semibold">{t(`glossary.terms.${term}.name`)}</dt>
                <dd className="mt-1">{t(`glossary.terms.${term}.def`)}</dd>
                <dd className="mt-1 text-muted">
                  {t('glossary.example')}: {t(`glossary.terms.${term}.example`)}
                </dd>
                <dd className="mt-2 text-sm">
                  {t('glossaryPage.seeAlso')}:{' '}
                  {(TERM_LINKS[term] ?? []).map((target, i) => (
                    <span key={internalLinkKey(target)} className="text-primary [&_a]:underline">
                      {i > 0 && ', '}
                      <InternalLink target={target} />
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
