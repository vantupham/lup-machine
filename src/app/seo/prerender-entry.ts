/**
 * Điểm vào cho bước prerender lúc build (build/prerender.ts nạp qua `runnerImport` của Vite, để vite.config.ts
 * không phải tự import mã ứng dụng). Trang tĩnh viết bằng tiếng Việt.
 */
import vi from '../../i18n/vi.json';
import { renderPageHtml, type HeadOptions } from './head';
import { publicPages, type PageMeta } from './pages';
import { renderSitemap, SITEMAP_FILE } from './sitemap';
import { OG_DIR, OG_HEIGHT, OG_WIDTH, ogCard, type OgCard } from './og';
import { ogTemplateHtml } from './og-template';
import { SOCIAL_HANDLE } from './site';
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

export interface OgImageJobs {
  readonly cards: readonly OgCard[];
  readonly handle: string;
  readonly outDir: string;
  readonly width: number;
  readonly height: number;
}

/** Việc cần làm cho scripts/build-og-images.mjs: một ảnh cho mỗi trang công khai. */
export function ogImageJobs(): OgImageJobs {
  const t = createTranslator(vi);
  return { cards: publicPages(t).map((page) => ogCard(page, t)), handle: SOCIAL_HANDLE, outDir: OG_DIR, width: OG_WIDTH, height: OG_HEIGHT };
}

export { ogTemplateHtml, renderPageHtml, renderSitemap, SITEMAP_FILE };
