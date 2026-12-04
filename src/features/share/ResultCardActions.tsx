import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { downloadBlob } from '@/ui/download';
import { getErrorMessage } from '@/ui/error-message';
import { Download, Share2 } from '@/ui/icons';
import { isShareAbort } from '@/app/share/share-links';
import { resultCardText, type ResultCardData } from './result-card';

const FILE_NAME = 'lupmachine-ket-qua.png';

/** Trình duyệt chia sẻ được tệp ảnh qua bảng chia sẻ của máy (điện thoại: Zalo, Messenger, Instagram…). */
function canShareFile(file: File): boolean {
  return typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
}

/** "Khoe kết quả": tải hoặc chia sẻ thẻ kết quả PNG (vẽ ngay trên máy, không gửi dữ liệu đi đâu). */
export function ResultCardActions({ data }: { readonly data: ResultCardData }) {
  const { t, i18n } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supportsShare = typeof navigator.share === 'function' && typeof navigator.canShare === 'function';

  const makeFile = async (): Promise<File> => {
    const { renderResultCard } = await import('./result-card.browser');
    const blob = await renderResultCard(resultCardText(t, i18n.language, data));
    return new File([blob], FILE_NAME, { type: 'image/png' });
  };

  const run = async (action: 'download' | 'share') => {
    setBusy(true);
    setError(null);
    try {
      const file = await makeFile();
      if (action === 'share' && canShareFile(file)) await navigator.share({ files: [file], title: t('resultCard.title') });
      else downloadBlob(FILE_NAME, file);
    } catch (e: unknown) {
      if (isShareAbort(e)) return;
      console.error('Không tạo được thẻ kết quả', e);
      setError(t('resultCard.error', { message: getErrorMessage(e) }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="result-card-title" className="lab-card space-y-2 p-4 text-sm">
      <h3 id="result-card-title" className="font-semibold">
        {t('resultCard.title')}
      </h3>
      <div className="flex flex-wrap gap-2">
        {supportsShare && (
          <button type="button" className="btn btn-primary text-sm" disabled={busy} onClick={() => void run('share')}>
            <Share2 /> {t('resultCard.share')}
          </button>
        )}
        <button type="button" className="btn btn-ghost text-sm" disabled={busy} onClick={() => void run('download')}>
          <Download /> {t('resultCard.download')}
        </button>
      </div>
      <p className="text-muted">{t('resultCard.privacy')}</p>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
