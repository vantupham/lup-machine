import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ClassRecord, SampleRecord } from '@/storage/db';
import type { ModelCardFields } from '@/storage/schemas/model-card';
import { useRepositories } from '@/storage/repository-context';
import { useDeepChecks } from '@/features/studio/image/deep-check/useDeepChecks';
import { useImageLabContext } from '@/features/studio/image/lab/ImageLabContext';
import { buildImageLecture } from './build-image-script';
import { featureItems, imageLectureInput, isCurrentModelLatest, testEvaluation } from './image-lecture-input';
import { useOddImage } from './useOddImage';
import { useLectureCam } from './useLectureCam';
import { summarizeFeatures } from '@/core/lecture/feature-summary';
import type { LectureNotice, LectureOptions, LectureSource } from './lecture-source';
import { LectureImagesCancelled, loadLectureImages } from './lecture-images.browser';
import type { LectureImageAsset } from './render/paint-env';


type ImagesPhase = 'loading' | 'ready' | 'error';

interface LoadedImages {
  /** Danh sách id đã tải: kịch bản đổi ảnh thì coi như đang tải lại. */
  readonly key: string;
  readonly phase: 'ready' | 'error';
  readonly map: ReadonlyMap<string, LectureImageAsset>;
}

const NO_IMAGES: ReadonlyMap<string, LectureImageAsset> = new Map();

/** Ảnh thật mà kịch bản dùng, đã làm mờ mặt; lỗi ở bất kỳ ảnh nào thì video không kèm ảnh nào. */
function useLectureImages(samples: readonly SampleRecord[], ids: readonly string[]) {
  const key = ids.join('|');
  const [loaded, setLoaded] = useState<LoadedImages | null>(null);
  useEffect(() => {
    let isActive = true;
    loadLectureImages(samples, key ? key.split('|') : [], () => !isActive).then(
      (map) => isActive && setLoaded({ key, phase: 'ready', map }),
      (error: unknown) => {
        if (error instanceof LectureImagesCancelled) return;
        console.error('Không làm mờ được ảnh cho video', error);
        if (isActive) setLoaded({ key, phase: 'error', map: NO_IMAGES });
      },
    );
    return () => {
      isActive = false;
    };
    // Ảnh cố định theo id: chỉ tải lại khi danh sách ảnh đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const isCurrent = loaded?.key === key;
  const phase: ImagesPhase = isCurrent ? loaded.phase : 'loading';
  return { phase, images: isCurrent ? loaded.map : NO_IMAGES };
}

export const NO_NOTES: readonly { readonly step: string; readonly text: string }[] = [];

/**
 * Ghi chép sổ tay của dự án (chỉ dùng khi được phép đưa chữ học sinh viết vào video).
 * Gắn với id dự án: đổi dự án thì không bao giờ dùng tạm ghi chép của dự án cũ.
 */
export function useNotes(projectId: string) {
  const repos = useRepositories();
  const [loaded, setLoaded] = useState<{ readonly projectId: string; readonly notes: typeof NO_NOTES } | null>(null);
  useEffect(() => {
    let isActive = true;
    repos.notebook.list(projectId).then(
      (found) => isActive && setLoaded({ projectId, notes: found }),
      (error: unknown) => console.error('Không đọc được sổ tay', error),
    );
    return () => {
      isActive = false;
    };
  }, [repos, projectId]);
  return loaded?.projectId === projectId ? loaded.notes : NO_NOTES;
}

export function useModelCard(projectId: string): ModelCardFields | null {
  const repos = useRepositories();
  const [card, setCard] = useState<ModelCardFields | null>(null);
  useEffect(() => {
    let isActive = true;
    repos.modelCards.get(projectId).then(
      (found) => isActive && setCard(found),
      (error: unknown) => console.error('Không đọc được thẻ mô hình', error),
    );
    return () => {
      isActive = false;
    };
  }, [repos, projectId]);
  return card;
}

/** Dựng kịch bản bài giảng từ trạng thái thật của trang dự án ảnh (mô hình đang mở, nhật ký, soi kỹ). */
export function useImageLecture(projectId: string, projectName: string, classes: readonly ClassRecord[], samples: readonly SampleRecord[], options: LectureOptions): LectureSource {
  const { t, i18n } = useTranslation();
  const lab = useImageLabContext();
  const deep = useDeepChecks(classes, samples);
  const modelCard = useModelCard(projectId);

  useEffect(() => {
    void deep.run();
    // Soi kỹ một lần khi mở bảng.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isDeepReady = deep.status.phase === 'idle' && deep.hasMeasured && deep.missingCount === 0;
  // Bản đồ 2D + "ảnh giống nhất": chỉ tính lại khi vector đổi (không phụ thuộc lựa chọn của bảng).
  const featureSummary = useMemo(() => summarizeFeatures(featureItems(classes, samples, lab.features)), [classes, samples, lab.features]);
  const lastEpoch = lab.snapshots.at(-1)?.epoch ?? null;
  const current = useMemo(
    () => ({
      runNumber: lab.currentRunNumber,
      fingerprint: lab.fingerprint,
      isStale: lab.isStale,
      isTraining: lab.isTraining,
      isFinalEpoch: lab.shownEpoch !== null && lab.shownEpoch === lastEpoch,
      predictions: lab.predictions,
    }),
    [lab.currentRunNumber, lab.fingerprint, lab.isStale, lab.isTraining, lab.shownEpoch, lastEpoch, lab.predictions],
  );
  // Mô hình cuối và đúng dữ liệu Huấn luyện của nó (để phát lại một bước học, tìm ảnh tiêu biểu, tính CAM).
  const finalParams = lab.snapshots.at(-1)?.params ?? null;
  const model = useMemo(
    () =>
      lab.readiness.readiness === 'ready' && finalParams
        ? { params: finalParams, train: lab.readiness.data.train, trainIds: lab.readiness.trainSamples.map((s) => s.id) }
        : null,
    [lab.readiness, finalParams],
  );
  const testItems = useMemo(() => testEvaluation({ samples, runs: lab.experiments.runs, current })?.items ?? null, [samples, lab.experiments.runs, current]);
  // Chỉ đo bằng mô hình khi nó đúng là lần chạy mới nhất (cùng điều kiện với cảnh Đánh giá).
  const isLatest = isCurrentModelLatest({ runs: lab.experiments.runs, current });
  const cam = useLectureCam(samples, testItems, isLatest ? finalParams : null);
  const odd = useOddImage(isLatest ? finalParams : null);
  const notes = useNotes(projectId);
  const input = useMemo(
    () =>
      imageLectureInput({
        projectName,
        classes,
        samples,
        runs: lab.experiments.runs,
        current,
        model,
        cam: cam.cam,
        oddImage: odd.oddImage,
        notes,
        deepCheck: isDeepReady ? { duplicates: deep.duplicates, backgrounds: deep.backgrounds, images: deep.images } : null,
        vectors: lab.features,
        featureSummary,
        modelCard,
        level: options.level,
        includeStudentWriting: options.includeStudentWriting,
      }),
    [projectName, classes, samples, lab.experiments.runs, current, model, cam.cam, odd.oddImage, notes, isDeepReady, deep.duplicates, deep.backgrounds, deep.images, lab.features, featureSummary, modelCard, options.level, options.includeStudentWriting],
  );
  const script = useMemo(() => buildImageLecture(t, i18n.language, input), [t, i18n.language, input]);
  const imageIds = useMemo(() => script?.images.map((ref) => ref.id) ?? [], [script]);
  const images = useLectureImages(samples, imageIds);

  const camPhase = cam.phase === 'loading' || odd.phase === 'loading' ? 'loading' : cam.phase;
  const notices: LectureNotice[] = [
    ...(deep.status.phase === 'running' ? [{ text: t('lecture.panel.checking', { done: deep.status.done, total: deep.status.total }), tone: 'muted' as const }] : []),
    ...(deep.status.phase === 'error' ? [{ text: t('lecture.panel.checkError', { message: deep.status.message }), tone: 'danger' as const }] : []),
    ...(input.evaluation === null ? [{ text: t('lecture.panel.noEvaluation'), tone: 'muted' as const }] : []),
    ...(images.phase === 'error' ? [{ text: t('lecture.panel.thumbsError'), tone: 'muted' as const }] : []),
  ];
  return {
    script,
    images: images.images,
    imagesPhase: images.phase,
    isBusy: images.phase === 'loading' || camPhase === 'loading' || deep.status.phase === 'running',
    notices,
  };
}
