import { useTranslation } from 'react-i18next';
import { useScrollToHash } from '@/features/glossary/GlossaryPage';
import { FAQ_ITEMS } from './faq-catalog';
import { PageShareButton } from '@/app/share/ShareButton';

/** Trang Hỏi đáp: câu hỏi thường gặp, mỗi câu có neo riêng để gửi thẳng cho phụ huynh, thầy cô. */
export function FaqPage() {
  const { t } = useTranslation();
  useScrollToHash();

  return (
    <div className="max-w-3xl space-y-8">
      <header className="space-y-2">
        <h1 className="font-display text-4xl font-bold">{t('faq.title')}</h1>
        <p className="text-lg text-muted">{t('faq.lead')}</p>
        <PageShareButton />
      </header>
      {FAQ_ITEMS.map(({ id, anchor }) => (
        <section key={id} id={anchor} aria-labelledby={`${anchor}-q`} className="scroll-mt-24 space-y-2">
          <h2 id={`${anchor}-q`} className="font-display text-xl font-semibold">
            {t(`faq.items.${id}.q`)}
          </h2>
          <p className="leading-relaxed">{t(`faq.items.${id}.a`)}</p>
        </section>
      ))}
    </div>
  );
}
