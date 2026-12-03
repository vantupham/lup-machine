import i18n from '@/i18n';
import type { LectureScene, LectureScript, LectureStep } from '../lecture-script';
import type { LectureTimeline } from '../script-timeline';
import { chaptersText, formatChapterTime, youtubeChapters } from './youtube-chapters';

const t = i18n.getFixedT('vi');

/** Kịch bản giả: mỗi phần tử là [bước hoặc null, số giây của cảnh]. */
function make(parts: ReadonlyArray<readonly [LectureStep | null, number]>): { script: LectureScript; timeline: LectureTimeline } {
  let at = 0;
  const scenes: LectureScene[] = [];
  const times: Array<{ id: string; start: number; end: number }> = [];
  parts.forEach(([step, seconds], i) => {
    scenes.push({ id: 'title', title: `c${i}`, step, lines: [], visual: { kind: 'outro' } } as unknown as LectureScene);
    times.push({ id: 'title', start: at, end: at + seconds });
    at += seconds;
  });
  const script = { language: 'vi', level: 'explore', images: [], scenes } as unknown as LectureScript;
  return { script, timeline: { scenes: times, cues: [], duration: at } as unknown as LectureTimeline };
}

describe('mốc thời gian YouTube', () => {
  test('định dạng thời gian như YouTube đọc', () => {
    expect(formatChapterTime(0)).toBe('0:00');
    expect(formatChapterTime(65.9)).toBe('1:05');
    expect(formatChapterTime(3723)).toBe('1:02:03');
  });

  test('mở đầu, từng bước (cảnh liền nhau cùng bước gộp một mốc), tổng kết; mốc đầu là 0:00', () => {
    const { script, timeline } = make([
      [null, 12],
      [1, 20],
      [1, 15],
      [2, 30],
      [4, 25],
      [null, 12],
      [null, 4],
    ]);
    expect(chaptersText(youtubeChapters(t, script, timeline))).toBe(
      ['0:00 Mở đầu', '0:12 Bước 1/6: Dữ liệu', '0:47 Bước 2/6: Kiểm tra dữ liệu', '1:17 Bước 4/6: Huấn luyện', '1:42 Tổng kết'].join('\n'),
    );
  });

  test('đoạn ngắn hơn 10 giây nhập vào đoạn liền sau (kể cả mở đầu, mốc đầu vẫn 0:00); đoạn cuối quá ngắn nhập vào đoạn trước', () => {
    const { script, timeline } = make([
      [null, 3],
      [1, 30],
      [2, 5],
      [3, 30],
      [4, 20],
      [null, 6],
    ]);
    expect(chaptersText(youtubeChapters(t, script, timeline))).toBe(['0:00 Bước 1/6: Dữ liệu', '0:33 Bước 3/6: Biểu diễn', '1:08 Bước 4/6: Huấn luyện'].join('\n'));
  });

  test('mỗi đoạn đều dài ít nhất 10 giây', () => {
    const { script, timeline } = make([
      [null, 9],
      [1, 9],
      [2, 9],
      [3, 25],
      [4, 9],
      [5, 40],
      [null, 9],
    ]);
    const chapters = youtubeChapters(t, script, timeline);
    expect(chapters[0]!.start).toBe(0);
    const ends = [...chapters.slice(1).map((c) => c.start), timeline.duration];
    chapters.forEach((c, i) => expect(ends[i]! - c.start).toBeGreaterThanOrEqual(10));
  });

  test('không đủ 3 mốc (bản ngắn không có bước) thì không có mục này', () => {
    const { script, timeline } = make([
      [null, 30],
      [null, 20],
    ]);
    expect(youtubeChapters(t, script, timeline)).toEqual([]);
  });
});
