/**
 * Chia câu âm vị quá dài thành nhiều đoạn trước khi đưa vào mô hình: Piper đọc câu rất dài chậm và dễ méo
 * (chú thích dài không có dấu chấm, tên dự án dài). Ưu tiên cắt sau dấu phẩy / chấm phẩy / hai chấm, rồi mới tới
 * khoảng trắng giữa các từ, để chỗ ngắt nghe tự nhiên.
 */

/** ~300 ký hiệu âm vị ≈ 60 âm tiết ≈ 13 giây đọc. */
export const MAX_SYMBOLS_PER_CHUNK = 300;

function splitKeepingDelimiter(text: string, delimiter: RegExp): string[] {
  return text.split(delimiter).filter((part) => part.trim() !== '');
}

/** Ghép các mảnh liền nhau thành đoạn không vượt `max` ký hiệu. */
function pack(parts: readonly string[], max: number, joiner: string): string[] {
  const chunks: string[] = [];
  let current = '';
  for (const part of parts) {
    const candidate = current === '' ? part : `${current}${joiner}${part}`;
    if (current !== '' && Array.from(candidate).length > max) {
      chunks.push(current);
      current = part;
    } else {
      current = candidate;
    }
  }
  if (current !== '') chunks.push(current);
  return chunks;
}

export function chunkSentence(sentence: string, max = MAX_SYMBOLS_PER_CHUNK): string[] {
  if (Array.from(sentence).length <= max) return [sentence];
  // Cắt ngay sau dấu ngắt (dấu vẫn dính ở cuối mảnh trước), bỏ khoảng trắng đầu mảnh sau.
  const clauses = splitKeepingDelimiter(sentence, /(?<=[,;:])\s+/u);
  return pack(clauses, max, ' ').flatMap((clause) =>
    Array.from(clause).length <= max ? [clause] : pack(splitKeepingDelimiter(clause, /\s+/u), max, ' '),
  );
}

export function chunkSentences(sentences: readonly string[], max = MAX_SYMBOLS_PER_CHUNK): string[] {
  return sentences.flatMap((sentence) => chunkSentence(sentence, max));
}
