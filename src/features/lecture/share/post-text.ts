/**
 * Bài đăng gợi ý kèm video (tệp .txt để dán vào TikTok, Facebook, YouTube): tiêu đề, mô tả ngắn, đường link,
 * thẻ hashtag và ĐẦY ĐỦ ghi công (ảnh CC BY, giọng máy) — trên video chỉ có dòng ghi công ngắn.
 */
import type { TFunction } from 'i18next';
import type { ImageCredit } from '@/storage/db';
import { uniqueCredits, type LectureScript } from '../lecture-script';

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
}

export function buildPostText(t: TFunction, language: string, { projectName, classNames, script }: PostInput): string {
  const classes = new Intl.ListFormat(language, { type: 'conjunction' }).format(classNames);
  const credits = allCredits(script);
  const lines = [
    t('lecture.share.postTitle', { name: projectName, classes }),
    '',
    t('lecture.share.postBody'),
    t('lecture.share.postLink', { url: t('lecture.canvas.outroUrl') }),
    '',
    t('lecture.share.hashtags'),
  ];
  if (credits.length > 0) {
    lines.push('', t('lecture.share.creditsHeading'));
    for (const c of credits) {
      const link = licenseLink(c);
      lines.push(`- ${c.author} (${c.license}${link ? `, ${link}` : ''}): ${c.source}`);
    }
    // CC BY yêu cầu ghi rõ đã thay đổi gì so với tác phẩm gốc.
    lines.push(t('lecture.share.changes'));
  }
  return `${lines.join('\n')}\n`;
}
