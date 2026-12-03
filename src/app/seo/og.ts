/**
 * Ảnh xem trước khi chia sẻ (Open Graph, 1200×630) cho từng trang công khai.
 * Ảnh được dựng sẵn bằng scripts/build-og-images.mjs (Chromium của Playwright) và commit vào public/og/,
 * vì job deploy không có trình duyệt. Kiểm thử bảo đảm mọi trang công khai đều có ảnh, không thừa ảnh cũ.
 */
import type { PageMeta, Translate } from './pages';
import { SITE_URL } from './site';

export const OG_DIR = 'og';
export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

/** Tên tệp ảnh của một đường dẫn: '/' → trang-chu.png, '/bai-hoc/x' → bai-hoc--x.png. */
export function ogImageName(path: string): string {
  const trimmed = path.replace(/^\/+|\/+$/g, '');
  return `${trimmed === '' ? 'trang-chu' : trimmed.replace(/\//g, '--')}.png`;
}

export function ogImageUrl(path: string): string {
  return `${SITE_URL}/${OG_DIR}/${ogImageName(path)}`;
}

/** Nội dung chữ trên ảnh. */
export interface OgCard {
  readonly file: string;
  /** Dòng nhỏ phía trên (loại trang). */
  readonly kicker: string;
  /** Tiêu đề lớn. */
  readonly headline: string;
  readonly footer: string;
}

function kickerFor(page: PageMeta, t: Translate): string {
  switch (page.learning?.resourceType) {
    case 'lesson plan':
      return t('seo.og.lesson', { minutes: page.learning.minutes ?? 0 });
    case 'worksheet':
      return t('seo.og.worksheet');
    case 'interactive simulation':
      return t('seo.og.algo');
    default:
      return t('seo.og.section');
  }
}

/** Phiếu bài tập: dòng nhỏ đã ghi "Phiếu bài tập" → tiêu đề lớn chỉ là tên bài (trang cha), không lặp chữ. */
function headlineFor(page: PageMeta, t: Translate): string {
  if (page.isHome) return t('seo.og.homeHeadline');
  if (page.learning?.resourceType === 'worksheet') return page.breadcrumbs.at(-2)?.name ?? page.name;
  return page.name;
}

export function ogCard(page: PageMeta, t: Translate): OgCard {
  return {
    file: ogImageName(page.path),
    kicker: kickerFor(page, t),
    headline: headlineFor(page, t),
    footer: t('seo.og.footer'),
  };
}
