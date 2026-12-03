/**
 * Điểm vào cho bước prerender lúc build (build/prerender.ts nạp qua `runnerImport` của Vite, để vite.config.ts
 * không phải tự import mã ứng dụng). Trang tĩnh viết bằng tiếng Việt.
 */
import vi from '../../i18n/vi.json';
import { renderPageHtml, type HeadOptions } from './head';
import { publicPages, type PageMeta } from './pages';
import { renderSitemap, SITEMAP_FILE } from './sitemap';
import { createTranslator } from './translate';

export interface PrerenderData {
  readonly pages: readonly PageMeta[];
  readonly options: HeadOptions;
}

export function prerenderData(): PrerenderData {
  const t = createTranslator(vi);
  return {
    pages: publicPages(t),
    options: { siteName: t('seo.siteName'), lang: 'vi', locale: 'vi_VN', noscriptNote: t('seo.noscript') },
  };
}

export { renderPageHtml, renderSitemap, SITEMAP_FILE };
