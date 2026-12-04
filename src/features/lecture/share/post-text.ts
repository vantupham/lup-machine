/**
 * Bài đăng gợi ý kèm video (tệp .txt để dán vào TikTok, Facebook, YouTube): tiêu đề, mô tả ngắn, đường link,
 * lời mời theo dõi @lupmachine, hashtag (#LUPMachine đứng đầu), mốc thời gian YouTube và ĐẦY ĐỦ ghi công (ảnh CC BY, giọng máy) — trên video chỉ có dòng ghi công ngắn.
 */
import type { TFunction } from 'i18next';
import type { ImageCredit } from '@/storage/db';
import { uniqueCredits, type LectureScript } from '../lecture-script';
import type { LectureTimeline } from '../script-timeline';
import { chaptersText, youtubeChapters } from './youtube-chapters';

/** Link giấy phép Creative Commons suy từ tên ("CC BY 4.0", "CC BY-SA 2.0") khi nguồn ảnh không ghi link. */
export function licenseLink(credit: ImageCredit): string {
  if (credit.licenseUrl) return credit.licenseUrl;
  const cc = /^CC (BY(?:-(?:SA|ND|NC|NC-SA|NC-ND))?) (\d\.\d)$/.exec(credit.license.trim());
  return cc ? `https://creativecommons.org/licenses/${cc[1]!.toLowerCase()}/${cc[2]}/` : '';
}

/** Mọi ghi công của video: ảnh đã dùng và các mục trong cảnh ghi công (gồm giọng máy nếu có), mỗi mục một lần. */
export function allCredits(script: LectureScript): ImageCredit[] {
  const fromScene = script.scenes.flatMap((s) => (s.visual.kind === 'credits' ? s.visual.credits : []));
  return uniqueCredits([...script.images.map((ref) => ref.credit), ...fromScene]);
}

export interface PostInput {
  readonly projectName: string;
  readonly classNames: readonly string[];
  readonly script: LectureScript;
  /** Có dòng thời gian thì thêm mốc thời gian cho mô tả YouTube (bài giảng đầy đủ). */
  readonly timeline?: LectureTimeline;
}

export function buildPostText(t: TFunction, language: string, { projectName, classNames, script, timeline }: PostInput): string {
  const classes = new Intl.ListFormat(language, { type: 'conjunction' }).format(classNames);
  const credits = allCredits(script);
  // Dự án không phải ảnh: câu giới thiệu riêng (hậu tố _<loại>); hồi quy hỏi "đoán được … không".
  const context = script.subject;
  const isRegression = script.scenes.some((s) => s.visual.kind === 'trials' && s.visual.metric === 'r2');
  const lines = [
    t(isRegression ? 'lecture.share.postTitleRegression' : 'lecture.share.postTitle', { name: projectName, classes }),
    '',
    t('lecture.share.postBody', context ? { context } : {}),
    t('lecture.share.postLink', { url: t('lecture.canvas.outroUrl') }),
    t('lecture.share.follow'),
    '',
    t('lecture.share.hashtags'),
  ];
  const chapters = timeline ? youtubeChapters(t, script, timeline) : [];
  if (chapters.length > 0) lines.push('', t('lecture.share.chaptersHeading'), chaptersText(chapters));
  if (credits.length > 0) {
    lines.push('', t('lecture.share.creditsHeading'));
    for (const c of credits) {
      const link = licenseLink(c);
      lines.push(`- ${c.author} (${c.license}${link ? `, ${link}` : ''}): ${c.source}`);
    }
    // CC BY yêu cầu ghi rõ đã thay đổi gì so với tác phẩm gốc.
    lines.push(t(script.images.length > 0 ? 'lecture.share.changes' : 'lecture.share.changesVoice'));
  }
  return `${lines.join('\n')}\n`;
}
