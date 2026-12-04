/**
 * Chuyển một âm tiết tiếng Việt thành chuỗi âm vị theo đúng cách espeak-ng (giọng `vi`) mà các giọng Piper tiếng Việt đã học
 * (ký hiệu của espeak-ng cho tiếng Việt). Viết lại bằng quy tắc chính tả, không dùng espeak-ng (GPL-3.0):
 * đúng sai được kiểm bằng dữ liệu tham chiếu sinh từ espeak-ng (tests/fixtures/espeak-vi-reference.json).
 *
 * Cấu trúc âm tiết: [phụ âm đầu] [âm đệm w] [nhấn] [âm chính] [thanh] [âm cuối], ví dụ "khuyến" → x w ˈ iɛ ɜ n.
 */

type Tone = '' | '2' | 'ɜ' | '4' | '5' | '6';

/** Dấu thanh (dạng tổ hợp sau khi tách NFD) → ký hiệu thanh của espeak. */
const TONE_MARKS: ReadonlyMap<string, Tone> = new Map(Object.entries({
  '̀': '2', // huyền
  '́': 'ɜ', // sắc
  '̉': '4', // hỏi
  '̃': '5', // ngã
  '̣': '6', // nặng
} satisfies Record<string, Tone>));

/** Phụ âm đầu, dài trước ngắn sau để khớp "ngh" trước "ng". */
const ONSETS: ReadonlyArray<readonly [string, string]> = [
  ['ngh', 'ŋ'], ['ng', 'ŋ'], ['nh', 'ɲ'], ['ch', 'tʃ'], ['gh', 'ɣ'], ['gi', 'z'], ['kh', 'x'],
  ['ph', 'f'], ['qu', 'k'], ['th', 't'], ['tr', 'tʃ'],
  ['b', 'b'], ['c', 'k'], ['d', 'z'], ['đ', 'ɗ'], ['g', 'ɣ'], ['h', 'h'], ['k', 'k'], ['l', 'l'],
  ['m', 'm'], ['n', 'n'], ['p', 'p'], ['r', 'z'], ['s', 's'], ['t', 't̪'], ['v', 'v'], ['x', 's'],
];

/** Âm chính, dài trước ngắn sau ("iê" trước "i"). */
const NUCLEI: ReadonlyArray<readonly [string, string]> = [
  ['iê', 'iɛ'], ['yê', 'iɛ'], ['ia', 'iə'], ['ya', 'iə'], ['ươ', 'yə'], ['ưa', 'yə'], ['uô', 'uə'], ['ua', 'uə'],
  ['a', 'aː'], ['ă', 'a'], ['â', 'ə'], ['e', 'ɛ'], ['ê', 'e'], ['i', 'i'], ['y', 'i'],
  ['o', 'ɔ'], ['ô', 'o'], ['ơ', 'əː'], ['u', 'u'], ['ư', 'y'],
];

/** Bảng tra là Map (không phải object): chữ tự do như "constructor" không được trúng khóa có sẵn của Object. */
const CODAS: ReadonlyMap<string, string> = new Map(Object.entries({
  '': '', ng: 'ŋ', nh: 'ɲ', ch: 'c', c: 'c', m: 'm', n: 'n', p: 'p', t: 't̪', i: 'j', y: 'j', o: 'w', u: 'w',
}));

const VOWELS = new Set('aăâeêioôơuưy');

/** Từ hư espeak đọc nhẹ (nhấn phụ ˌ thay cho ˈ). */
export const WEAK_WORDS: ReadonlySet<string> = new Set([
  'bị', 'bởi', 'cho', 'chưa', 'chẳng', 'con', 'các', 'cái', 'còn', 'của', 'hoặc', 'khi', 'khoảng', 'không', 'là',
  'lúc', 'mà', 'mọi', 'mỗi', 'như', 'nhưng', 'những', 'nên', 'nếu', 'phải', 'sẽ', 'thì', 'tới', 'từ', 'và', 'vì',
  'vẫn', 'với', 'đang', 'đã', 'được', 'đến', 'để',
]);

interface Parsed {
  readonly onset: string;
  readonly glide: boolean;
  /** Âm chính theo chữ viết ("iê", "a", …). */
  readonly nucleus: string;
  readonly coda: string;
  readonly tone: Tone;
  /** Dấu thanh đặt trên chữ "o" của âm đệm ("tọa"): espeak đọc khác, xem `syllablePhonemes`. */
  readonly toneOnGlide: boolean;
}

/** Tách dấu thanh khỏi âm tiết (giữ dấu mũ, móc, trăng). Trả về null nếu có nhiều hơn một dấu thanh. */
function splitTone(word: string): { base: string; tone: Tone; toneIndex: number } | null {
  let tone: Tone = '';
  let toneIndex = -1;
  let base = '';
  for (const ch of word.normalize('NFD')) {
    const mark = TONE_MARKS.get(ch);
    if (mark === undefined) {
      base += ch;
      continue;
    }
    if (tone !== '') return null;
    tone = mark;
    toneIndex = base.normalize('NFC').length - 1;
  }
  return { base: base.normalize('NFC'), tone, toneIndex };
}

function splitOnset(base: string): { onset: string; rest: string } {
  // "gì", "gin": chữ i thuộc vần, "gi" vẫn đọc /z/.
  if (base.startsWith('gi') && (base.length === 2 || !VOWELS.has(base[2] ?? ''))) {
    return { onset: 'gi', rest: base.slice(1) };
  }
  // "giết", "giếng", "giềng": vần "iê" + âm cuối mượn chữ i của "gi" (đọc /ziə/); "giê" không âm cuối đọc /ze/.
  if (base.startsWith('giê') && base.length > 3) return { onset: 'gi', rest: base.slice(1) };
  for (const [letters] of ONSETS) {
    if (base.startsWith(letters)) return { onset: letters, rest: base.slice(letters.length) };
  }
  return { onset: '', rest: base };
}

function splitGlide(onset: string, rest: string, hasTone: boolean): { glide: boolean; rest: string } {
  if (onset === 'qu') {
    // "quốc": u thuộc âm chính "uô", không phải âm đệm.
    return rest.startsWith('ô') ? { glide: false, rest: `u${rest}` } : { glide: true, rest };
  }
  const next = rest[1] ?? '';
  // "oo" (boóng): chỉ khi có dấu thanh espeak mới đọc âm đệm /w/; "boong" đọc như "bong".
  if (rest.startsWith('oo')) return { glide: hasTone, rest: rest.slice(1) };
  // "oa", "oă", "oe": o là âm đệm /w/; "uâ", "uê", "uy", "uơ": u là âm đệm.
  const isGlide = (rest[0] === 'o' && 'aăe'.includes(next)) || (rest[0] === 'u' && 'âêyơ'.includes(next));
  return next !== '' && isGlide ? { glide: true, rest: rest.slice(1) } : { glide: false, rest };
}

/** Phân tích một âm tiết (đã viết thường). null nếu không phải âm tiết tiếng Việt hợp lệ. */
export function parseSyllable(word: string): Parsed | null {
  const split = splitTone(word);
  if (!split) return null;
  const { onset, rest: afterOnset } = splitOnset(split.base);
  const { glide, rest } = splitGlide(onset, afterOnset, split.tone !== '');
  for (const [letters] of NUCLEI) {
    if (!rest.startsWith(letters)) continue;
    const coda = rest.slice(letters.length);
    if (!CODAS.has(coda)) continue;
    // "ua"/"ia"/"ưa" chỉ đứng cuối; khi có âm cuối thì phải viết "uô"/"iê"/"ươ".
    if ((letters === 'ua' || letters === 'ia' || letters === 'ưa' || letters === 'ya') && coda !== '') continue;
    const glideLetterIndex = onset.length;
    const toneOnGlide = glide && onset !== 'qu' && split.toneIndex === glideLetterIndex;
    return { onset, glide, nucleus: letters, coda, tone: split.tone, toneOnGlide };
  }
  return null;
}

function nucleusSound(p: Parsed): string {
  const base = NUCLEI.find(([letters]) => letters === p.nucleus)?.[1] ?? '';
  if (p.nucleus === 'a' && (p.coda === 'y' || p.coda === 'u')) return 'a';
  if (p.nucleus === 'a' && (p.coda === 'nh' || p.coda === 'ch')) return 'e-';
  if (p.nucleus === 'ư' && p.coda === 'u') return 'i';
  return base;
}

function codaSound(p: Parsed, nucleus: string): string {
  if (p.coda === 'c' && (nucleus === 'ɔ' || nucleus === 'o')) return 'k';
  return CODAS.get(p.coda) ?? '';
}

/** Âm vị của một âm tiết tiếng Việt; null nếu không phải âm tiết hợp lệ (để bên gọi đánh vần hoặc tra từ điển). */
export function syllablePhonemes(word: string): string | null {
  const lower = word.toLowerCase();
  const p = parseSyllable(lower);
  if (!p) return null;
  const onset = ONSETS.find(([letters]) => letters === p.onset)?.[1] ?? '';
  const stress = WEAK_WORDS.has(lower.normalize('NFC')) ? 'ˌ' : 'ˈ';
  const nucleus = nucleusSound(p);
  // "tọa", "họa": espeak bỏ âm đệm và đọc "o" + "a" khi dấu nặng nằm trên chữ o.
  if (p.toneOnGlide && p.tone === '6' && p.nucleus === 'a' && p.coda === '') return `${onset}${stress}oaː6`;
  const glide = p.glide ? 'w' : '';
  // "ây": espeak ghi /əɪ/ là một khối, thanh đứng sau.
  if (p.nucleus === 'â' && p.coda === 'y') return `${onset}${glide}${stress}əɪ${p.tone}`;
  // "âu", "êu" thanh ngang: espeak ghi rõ thanh 1.
  const tone = p.tone === '' && (p.nucleus === 'â' || p.nucleus === 'ê') && p.coda === 'u' ? '1' : p.tone;
  return `${onset}${glide}${stress}${nucleus}${tone}${codaSound(p, nucleus)}`;
}
