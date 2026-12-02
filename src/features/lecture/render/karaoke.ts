/**
 * Phụ đề kiểu mạng xã hội (karaoke) cho bản ngắn: chữ to, viền đậm, sáng lên từng từ theo lời đọc.
 * Không có mốc thời gian từng từ, nên chia thời gian của đoạn phụ đề theo độ dài mỗi từ
 * (từ dài đọc lâu hơn); đủ khớp để mắt theo kịp giọng.
 */
import type { Cue } from '@/core/lecture/subtitles';

export interface KaraokeState {
  readonly words: readonly string[];
  /** Từ đang được đọc (−1: chưa tới từ nào). */
  readonly active: number;
}

/** Trọng số thời gian của một từ: số chữ cái (+1 cho khoảng nghỉ), tối thiểu 2. */
const weight = (word: string): number => Math.max(2, Array.from(word.replace(/[^\p{L}\p{N}]/gu, '')).length + 1);

export function karaokeAt(cue: Cue, time: number): KaraokeState {
  const words = cue.text.split(/\s+/).filter((w) => w !== '');
  if (words.length === 0) return { words, active: -1 };
  const span = Math.max(1e-6, cue.end - cue.start);
  const done = Math.min(1, Math.max(0, (time - cue.start) / span));
  const weights = words.map(weight);
  const total = weights.reduce((s, w) => s + w, 0);
  let acc = 0;
  for (const [i, w] of weights.entries()) {
    acc += w;
    if (done * total < acc) return { words, active: i };
  }
  return { words, active: words.length - 1 };
}

/**
 * Vùng an toàn của phụ đề trên khổ dọc: nút thích / bình luận của TikTok, Reels, Shorts nằm ở mép phải
 * và 20% dưới cùng. Trả về tâm ngang (lệch trái một chút), bề rộng tối đa và đường đáy của khối chữ (tỉ lệ khung).
 */
export const KARAOKE_SAFE_ZONE = { centerX: 0.46, maxWidth: 0.78, bottom: 0.76 } as const;
