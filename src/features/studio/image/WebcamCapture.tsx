import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { StoredImage } from '@/storage/db';
import { Dialog } from '@/ui/Dialog';
import { FaceBlurError } from './face-blur-error';
import { useCamera } from './useCamera';
import { useObjectUrl } from './useObjectUrl';
import { LoaderCircle, Lock } from '@/ui/icons';
import { useDelayedFlag } from '@/ui/use-delayed-flag';

/** Chụp liên tục khoảng 6–7 ảnh mỗi giây khi giữ nút. */
const BURST_INTERVAL_MS = 150;
/** Khung hình xử lý lâu hơn chừng này (thường là lần đầu: tải bộ làm mờ khuôn mặt) thì báo "đang chuẩn bị". */
const SLOW_FRAME_MS = 300;

interface WebcamCaptureProps {
  readonly title: string;
  readonly remaining: number;
  readonly captureFrame: (video: HTMLVideoElement) => Promise<StoredImage>;
  readonly onDone: (images: StoredImage[]) => void;
}

export function WebcamCapture({ title, remaining, captureFrame, onDone }: WebcamCaptureProps) {
  const { t } = useTranslation();
  const { videoRef, state } = useCamera();
  const capturedRef = useRef<StoredImage[]>([]);
  const timerRef = useRef<number | null>(null);
  /** Ảnh đã chụp trong lần mở hộp này, để xem lại ngay khi đang chụp. */
  const [shots, setShots] = useState<readonly StoredImage[]>([]);
  const count = shots.length;
  const [error, setError] = useState<string | null>(null);
  /** Một khung hình đang được xử lý (làm mờ, mã hóa): bỏ qua nhịp chụp tiếp theo thay vì chạy chồng. */
  const busyRef = useRef(false);
  const [isBusy, setIsBusy] = useState(false);

  const snap = useCallback(async () => {
    const video = videoRef.current;
    if (!video || busyRef.current || capturedRef.current.length >= remaining) return;
    busyRef.current = true;
    setIsBusy(true);
    try {
      const image = await captureFrame(video);
      capturedRef.current = [...capturedRef.current, image];
      setShots(capturedRef.current);
      setError(null);
    } catch (err: unknown) {
      setError(t(err instanceof FaceBlurError ? 'project.webcam.blurError' : 'project.webcam.snapError'));
    } finally {
      busyRef.current = false;
      setIsBusy(false);
    }
  }, [captureFrame, remaining, t, videoRef]);

  const stopBurst = useCallback(() => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  const startBurst = () => {
    stopBurst();
    void snap();
    timerRef.current = window.setInterval(() => void snap(), BURST_INTERVAL_MS);
  };

  useEffect(() => stopBurst, [stopBurst]);

  const finish = useCallback(() => {
    stopBurst();
    onDone(capturedRef.current);
  }, [onDone, stopBurst]);

  const isFull = count >= remaining;
  const isSlow = useDelayedFlag(isBusy, SLOW_FRAME_MS);

  return (
    <Dialog title={title} closeLabel={t('project.webcam.done')} onClose={finish}>
      <div className="grid gap-4 md:grid-cols-[auto_1fr]">
        <div className="relative aspect-square w-full max-w-sm overflow-hidden rounded border border-rule bg-black">
          {/* Lật ngang như gương; phần ngoài ô vuông giữa sẽ bị cắt khi lưu. */}
          <video ref={videoRef} muted playsInline className="h-full w-full -scale-x-100 object-cover" />
          {state !== 'ready' && (
            <p role={state === 'starting' ? 'status' : 'alert'} className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-white">
              {t(`project.webcam.${state}`)}
            </p>
          )}
        </div>
        <div className="space-y-3">
          <p className="font-mono text-2xl" role="status" aria-live="polite">
            {t('project.webcam.captured', { count })}
          </p>
          {isSlow && (
            <p className="flex items-center gap-2 text-sm text-primary" data-testid="webcam-preparing">
              <LoaderCircle className="animate-spin" /> {t('project.webcam.preparing')}
            </p>
          )}
          {isFull && <p className="text-sm text-warning">{t('project.webcam.full', { max: count })}</p>}
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary select-none"
              disabled={state !== 'ready' || isFull}
              onPointerDown={startBurst}
              onPointerUp={stopBurst}
              onPointerLeave={stopBurst}
              onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && startBurst()}
              onKeyUp={stopBurst}
            >
              <span aria-hidden="true" className="inline-block size-2.5 rounded-full bg-danger" /> {t('project.webcam.hold')}
            </button>
            {/* Khóa trong lúc đang xử lý khung trước (làm mờ, mã hóa) để cú bấm không bị bỏ qua âm thầm. */}
            <button type="button" className="btn btn-ghost" disabled={state !== 'ready' || isFull || isBusy} onClick={() => void snap()}>
              {t('project.webcam.snap')}
            </button>
          </div>
          {shots.length > 0 && (
            <ul aria-label={t('project.webcam.shotsLabel')} className="grid max-h-48 grid-cols-6 gap-1 overflow-y-auto sm:grid-cols-8" data-testid="webcam-shots">
              {[...shots].reverse().map((image, i) => (
                <ShotThumb key={shots.length - i} image={image} />
              ))}
            </ul>
          )}
          <p className="text-xs text-muted"><Lock /> {t('project.webcam.privacy')}</p>
        </div>
      </div>
    </Dialog>
  );
}

/** Ảnh vừa chụp, thu nhỏ: đúng ảnh sẽ được lưu vào lớp. */
function ShotThumb({ image }: { readonly image: StoredImage }) {
  const url = useObjectUrl(image);
  return (
    <li>
      <img src={url} alt="" width={48} height={48} className="aspect-square w-full rounded-sm object-cover" />
    </li>
  );
}
