import { useTranslation } from 'react-i18next';
import type { MachineStatus } from './useMachineVoices';

interface MachineVoiceStatusProps {
  readonly status: MachineStatus;
  readonly onRetry: () => void;
}

/** Tiến độ giọng máy: tải giọng (lần đầu), khởi động, đọc từng cảnh; lỗi thì có nút thử lại. */
export function MachineVoiceStatus({ status, onRetry }: MachineVoiceStatusProps) {
  const { t } = useTranslation();
  switch (status.phase) {
    case 'downloading': {
      const percent = status.total ? Math.min(100, Math.floor((status.loaded / status.total) * 100)) : null;
      return (
        <div className="space-y-1">
          <p>{t('lecture.voice.machineDownloading', { percent: percent ?? '…' })}</p>
          <progress className="w-full max-w-sm" max={100} value={percent ?? undefined} aria-label={t('lecture.voice.machineProgress')} />
        </div>
      );
    }
    case 'starting':
      return <p>{t('lecture.voice.machineStarting')}</p>;
    case 'generating':
      return <p>{t('lecture.voice.machineGenerating', { done: status.done + 1, total: status.total })}</p>;
    case 'error':
      return (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-danger">
          {t('lecture.voice.machineError', { message: status.message })}
          <button type="button" className="btn btn-ghost" onClick={onRetry}>
            {t('lecture.voice.machineRetry')}
          </button>
        </p>
      );
    default:
      return null;
  }
}
