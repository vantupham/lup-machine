/** Ảnh bìa PNG cho bài đăng: vẽ đúng khung hình của video tại `coverTime`, cùng độ phân giải xuất video. */
import type { LectureScript } from '../lecture-script';
import { renderFrame } from '../render/render-frame';
import type { PaintEnv } from '../render/paint-env';
import type { LectureTimeline } from '../script-timeline';
import { coverTime } from './cover';

export async function renderCover(script: LectureScript, timeline: LectureTimeline, env: PaintEnv): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = env.layout.size.width;
  canvas.height = env.layout.size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ canvas 2D');
  renderFrame(ctx, { script, timeline, time: coverTime(timeline, script.scenes[0]?.visual.kind === 'cover'), burnSubtitles: false }, env);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Không tạo được ảnh bìa'))), 'image/png');
  });
}
