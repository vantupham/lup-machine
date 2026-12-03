/**
 * Mốc thời gian (chapters) cho mô tả YouTube, theo các bước của video bài giảng.
 * Quy tắc YouTube: mốc đầu là 0:00, ít nhất 3 mốc, mỗi đoạn dài tối thiểu 10 giây.
 * Đoạn quá ngắn nhập vào đoạn liền sau (đoạn sau bắt đầu sớm hơn, nên mốc đầu vẫn là 0:00);
 * đoạn cuối quá ngắn nhập vào đoạn trước. Không đủ 3 mốc thì không có mục này.
 */
import type { TFunction } from 'i18next';
import type { LectureScript } from '../lecture-script';
import type { LectureTimeline } from '../script-timeline';

export const MIN_CHAPTER_SECONDS = 10;
export const MIN_CHAPTERS = 3;

export interface Chapter {
  readonly start: number;
  readonly title: string;
}

/** 0:00, 1:05, 1:02:03 (giây làm tròn xuống, như YouTube đọc). */
export function formatChapterTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

type GroupKey = number | 'intro' | 'end';

/** Nhóm các cảnh liền nhau theo bước; trước bước đầu là "Mở đầu", sau bước cuối là "Tổng kết". */
function groupStarts(script: LectureScript, timeline: LectureTimeline): Array<{ key: GroupKey; start: number }> {
  const groups: Array<{ key: GroupKey; start: number }> = [];
  let seenStep = false;
  script.scenes.forEach((scene, i) => {
    const time = timeline.scenes[i];
    if (!time) return;
    if (scene.step !== null) seenStep = true;
    const key: GroupKey = scene.step ?? (seenStep ? 'end' : 'intro');
    if (groups.at(-1)?.key !== key) groups.push({ key, start: time.start });
  });
  return groups;
}

export function youtubeChapters(t: TFunction, script: LectureScript, timeline: LectureTimeline): Chapter[] {
  const titleOf = (key: GroupKey): string =>
    key === 'intro'
      ? t('lecture.share.chapterIntro')
      : key === 'end'
        ? t('lecture.share.chapterEnd')
        : `${t('lecture.canvas.stepLabel', { n: key, total: 6 })}: ${t(`lecture.canvas.steps.${key}`)}`;

  const groups = groupStarts(script, timeline);
  const merged: Chapter[] = [];
  /** Mốc bắt đầu mượn từ đoạn quá ngắn ngay trước (đã nhập vào đoạn này). */
  let carry: number | null = 0;
  groups.forEach((group, i) => {
    const start = carry ?? group.start;
    const end = groups[i + 1]?.start ?? timeline.duration;
    const isLast = i === groups.length - 1;
    if (end - start < MIN_CHAPTER_SECONDS) {
      // Đoạn quá ngắn nhường mốc của mình cho đoạn sau.
      if (!isLast) {
        carry = start;
        return;
      }
      // Đoạn cuối quá ngắn: thuộc về đoạn trước (bỏ mốc của nó).
      if (merged.length > 0) return;
    }
    merged.push({ start, title: titleOf(group.key) });
    carry = null;
  });
  return merged.length >= MIN_CHAPTERS ? merged : [];
}

export function chaptersText(chapters: readonly Chapter[]): string {
  return chapters.map((c) => `${formatChapterTime(c.start)} ${c.title}`).join('\n');
}
