import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { downloadBlob, downloadText } from '@/ui/download';
import { getErrorMessage } from '@/ui/error-message';
import { Download } from '@/ui/icons';
import type { LectureScript } from '../lecture-script';
import type { PaintEnv } from '../render/paint-env';
import type { LectureTimeline } from '../script-timeline';
import { buildPostText } from './post-text';

/** Các việc người làm video tự xác nhận trước khi đăng (mặt trong ảnh đã được làm mờ tự động). */
export const CHECKLIST = ['noNames', 'permission', 'voiceConsent'] as const;
export type ChecklistItem = (typeof CHECKLIST)[number];

interface ShareToolsProps {
  readonly projectName: string;
  readonly classNames: readonly string[];
  readonly script: LectureScript;
  readonly timeline: LectureTimeline;
  /** Khung xuất (đúng độ phân giải video) để vẽ ảnh bìa. */
  readonly env: PaintEnv;
  /** Tên tệp không đuôi ("…-ban-ngan-9x16"). */
  readonly fileStem: string;
  /** Bản ngắn: hiện danh sách kiểm tra trước khi đăng. */
  readonly showChecklist: boolean;
  readonly checked: ReadonlySet<ChecklistItem>;
  readonly onCheck: (item: ChecklistItem, value: boolean) => void;
}

/** Đồ dùng khi đăng mạng xã hội: ảnh bìa, bài đăng gợi ý (có ghi công đầy đủ), kiểm tra quyền riêng tư. */
export function ShareTools({ projectName, classNames, script, timeline, env, fileStem, showChecklist, checked, onCheck }: ShareToolsProps) {
  const { t, i18n } = useTranslation();
  const [coverError, setCoverError] = useState<string | null>(null);

  const downloadCover = async () => {
    setCoverError(null);
    try {
      const { renderCover } = await import('./cover.browser');
      downloadBlob(`${fileStem}-anh-bia.png`, await renderCover(script, timeline, env));
    } catch (e: unknown) {
      console.error('Không tạo được ảnh bìa', e);
      setCoverError(getErrorMessage(e));
    }
  };

  const downloadPost = () => downloadText(`${fileStem}-bai-dang.txt`, buildPostText(t, i18n.language, { projectName, classNames, script, timeline }), 'text/plain');

  return (
    <section aria-labelledby="lecture-share-title" className="space-y-2 text-sm">
      <h3 id="lecture-share-title" className="text-base font-semibold">
        {t('lecture.share.title')}
      </h3>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-ghost" onClick={() => void downloadCover()}>
          <Download /> {t('lecture.share.cover')}
        </button>
        <button type="button" className="btn btn-ghost" onClick={downloadPost}>
          <Download /> {t('lecture.share.post')}
        </button>
      </div>
      {coverError && (
        <p role="alert" className="text-danger">
          {t('lecture.share.coverError', { message: coverError })}
        </p>
      )}
      {showChecklist && (
        <fieldset className="space-y-1 rounded border border-rule p-3">
          <legend className="px-1 font-semibold">{t('lecture.share.checklistTitle')}</legend>
          {/* Chỉ video có ảnh thật mới có khuôn mặt cần làm mờ. */}
          {script.images.length > 0 && (
            <label className="flex items-start gap-2 text-muted">
              <input type="checkbox" checked disabled className="mt-1" />
              {t('lecture.share.checkFaces')}
            </label>
          )}
          {CHECKLIST.map((item) => (
            <label key={item} className="flex items-start gap-2">
              <input type="checkbox" className="mt-1" checked={checked.has(item)} onChange={(e) => onCheck(item, e.target.checked)} />
              {t(`lecture.share.check.${item}`)}
            </label>
          ))}
          {checked.size < CHECKLIST.length && <p className="text-muted">{t('lecture.share.checklistNote')}</p>}
        </fieldset>
      )}
    </section>
  );
}
