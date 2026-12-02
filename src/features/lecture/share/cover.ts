import type { LectureTimeline } from '../script-timeline';

/**
 * Thời điểm lấy ảnh bìa: cuối cảnh mở đầu (tên dự án, các lớp, hàng ảnh thật đã hiện đủ, hết chuyển cảnh),
 * trước cảnh sau một chút để không dính hiệu ứng chuyển cảnh.
 */
export function coverTime(timeline: LectureTimeline): number {
  const first = timeline.scenes[0];
  if (!first) return 0;
  const end = timeline.scenes[1]?.start ?? first.end;
  return Math.max(first.start, end - 0.05);
}
