import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { pageForPath, type Translate } from './pages';
import { absoluteUrl } from './site';

/** Đặt (hoặc gỡ khi `href` null) thẻ canonical trong <head>. */
function setCanonical(href: string | null): void {
  const existing = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (href === null) {
    existing?.remove();
    return;
  }
  const link = existing ?? document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'canonical' }));
  link.href = href;
}

/**
 * Đổi tiêu đề tab, mô tả và canonical theo trang đang mở (HTML tĩnh chỉ đúng cho trang tải đầu tiên;
 * chuyển trang trong ứng dụng thì phải tự cập nhật). Trang riêng (dự án, không tồn tại): tên ứng dụng,
 * mô tả chung, không canonical.
 */
export function usePageMeta(): void {
  const { pathname } = useLocation();
  const { t, i18n } = useTranslation();

  useEffect(() => {
    const translate: Translate = (key, values) => t(key, { ...values });
    const page = pageForPath(pathname, translate);
    document.title = page?.title ?? translate('seo.siteName');
    document.querySelector('meta[name="description"]')?.setAttribute('content', page?.description ?? translate('seo.home.summary'));
    setCanonical(page ? absoluteUrl(page.path) : null);
  }, [pathname, t, i18n.language]);
}
