/**
 * Âm vị → dãy số đầu vào của mô hình Piper, theo `phoneme_id_map` trong tệp .onnx.json của giọng:
 * mỗi câu là ^ _ (âm vị _)… $, với _ là ký hiệu đệm sau mỗi âm vị (cách Piper huấn luyện).
 */
export type PhonemeIdMap = Readonly<Record<string, readonly number[]>>;

const BOS = '^';
const EOS = '$';
const PAD = '_';

function idOf(map: PhonemeIdMap, symbol: string): readonly number[] {
  const ids = Object.hasOwn(map, symbol) ? map[symbol] : undefined;
  if (ids === undefined) throw new Error(`Bảng âm vị của giọng thiếu ký hiệu "${symbol}"`);
  return ids;
}

/** Một câu âm vị → id. Âm vị không có trong bảng thì bỏ qua (Piper cũng làm vậy). */
export function sentenceToIds(sentence: string, map: PhonemeIdMap): number[] {
  const pad = idOf(map, PAD);
  const ids: number[] = [...idOf(map, BOS), ...pad];
  for (const symbol of Array.from(sentence)) {
    const symbolIds = Object.hasOwn(map, symbol) ? map[symbol] : undefined;
    if (symbolIds === undefined) continue;
    ids.push(...symbolIds, ...pad);
  }
  ids.push(...idOf(map, EOS));
  return ids;
}
