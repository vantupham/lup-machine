/** Cách đọc 160 con số của một đoạn âm thanh: độ to (dB) của 40 dải tần mel trong 4 đoạn thời gian. */
import type { TFunction } from 'i18next';
import { AUDIO, melBandCenters } from '@/core/audio/features';
import type { VectorDescriber } from './vector-lecture-input';

/** Tần số tròn chục để đọc cho dễ (máy đọc "một nghìn hai trăm năm mươi héc"). */
function roundHz(hz: number): number {
  return Math.round(hz / 10) * 10;
}

/** Mỗi đoạn một ô của dải thứ tư: 10 ô trải từ tần số thấp lên cao. */
const BAND_STEP = 4;

export function audioDescriber(t: TFunction): VectorDescriber {
  const { nMels: bands, timeSegments: segments } = AUDIO;
  const centers = melBandCenters().map(roundHz);
  const hz = (m: number) => centers[m] ?? 0;
  return {
    subject: 'audio',
    figure: (raw) => ({ type: 'spectrogram', values: raw, bands, segments }),
    cellLabel: (j) => t('lecture.trial.audioCell', { hz: hz(j % bands), part: Math.floor(j / bands) + 1 }),
    vectorCells: Array.from({ length: Math.ceil(bands / BAND_STEP) }, (_, i) => i * BAND_STEP),
    groups: Array.from({ length: bands }, (_, m) => ({
      label: t('lecture.trial.audioBand', { hz: hz(m) }),
      indices: Array.from({ length: segments }, (_, s) => s * bands + m),
    })),
  };
}
