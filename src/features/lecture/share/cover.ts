import type { LectureTimeline } from '../script-timeline';

/**
 * Thời điểm lấy ảnh bìa: video có bìa đầu thì lấy giữa bìa; không thì cuối cảnh mở đầu (tên dự án, các lớp,
 * hàng ảnh thật đã hiện đủ), trước cảnh sau một chút để không dính hiệu ứng chuyển cảnh.
 */
export function coverTime(timeline: LectureTimeline, hasCoverScene = false): number {
  const first = timeline.scenes[0];
  if (!first) return 0;
  if (hasCoverScene) return first.start + ((timeline.scenes[1]?.start ?? first.end) - first.start) / 2;
  const end = timeline.scenes[1]?.start ?? first.end;
  return Math.max(first.start, end - 0.05);
}
