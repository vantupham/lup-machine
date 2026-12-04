import { useEffect, useId, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Share2 } from '@/ui/icons';
import { pageForPath, type Translate } from '@/app/seo/pages';
import { absoluteUrl } from '@/app/seo/site';
import { canNativeShare, facebookShareUrl, isShareAbort, xShareUrl } from './share-links';

interface ShareButtonProps {
  /** Đường dẫn trang (không gồm /lupmachine). */
  readonly path: string;
  readonly title: string;
}

/**
 * Nút Chia sẻ: điện thoại mở bảng chia sẻ của máy (Zalo, Messenger…); máy tính mở menu
 * Sao chép link / Facebook / X. Link là địa chỉ trang tạo sẵn (có ảnh xem trước riêng).
 */
export function ShareButton({ path, title }: ShareButtonProps) {
  const { t } = useTranslation();
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const url = absoluteUrl(path);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [isOpen]);

  const share = async () => {
    setStatus(null);
    if (!canNativeShare()) {
      setIsOpen(!isOpen);
      return;
    }
    try {
      await navigator.share({ title, url });
    } catch (e: unknown) {
      if (!isShareAbort(e)) setIsOpen(true);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setStatus(t('share.copied'));
    } catch {
      // Không có quyền ghi bộ nhớ tạm (trình duyệt cũ, trang không an toàn): hiện link để tự chép.
      setStatus(t('share.copyError', { url }));
    }
  };

  return (
    <div ref={rootRef} className="relative inline-block print:hidden">
      <button type="button" className="btn btn-ghost text-sm" aria-expanded={canNativeShare() ? undefined : isOpen} aria-controls={menuId} onClick={() => void share()}>
        <Share2 /> {t('share.button')}
      </button>
      {isOpen && (
        <div id={menuId} role="group" aria-label={t('share.menuLabel')} className="absolute left-0 top-full z-40 mt-1 flex w-max flex-col gap-1 rounded border border-rule bg-paper p-2 text-sm shadow-lg">
          <button type="button" className="text-left text-primary hover:underline" onClick={() => void copy()}>
            {t('share.copy')}
          </button>
          <a className="text-primary hover:underline" href={facebookShareUrl(url)} target="_blank" rel="noopener noreferrer">
            {t('share.facebook')}
          </a>
          <a className="text-primary hover:underline" href={xShareUrl(url, title)} target="_blank" rel="noopener noreferrer">
            {t('share.x')}
          </a>
        </div>
      )}
      <span role="status" className="ml-2 text-sm text-muted">
        {status}
      </span>
    </div>
  );
}

/** Nút Chia sẻ cho trang công khai đang mở (tiêu đề lấy từ dữ liệu SEO); trang riêng thì không hiện. */
export function PageShareButton() {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const translate: Translate = (key, values) => t(key, { ...values });
  const page = pageForPath(pathname, translate);
  return page ? <ShareButton path={page.path} title={page.title} /> : null;
}
