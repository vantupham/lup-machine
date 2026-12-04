// Sinh tests/fixtures/espeak-vi-reference.json: cách espeak-ng đọc tiếng Việt, làm chuẩn để kiểm src/core/tts.
//
// espeak-ng là GPL-3.0 nên KHÔNG nằm trong ứng dụng; script này chỉ chạy trên máy nhà phát triển.
// Cài tạm ở một thư mục ngoài repo rồi trỏ tới đó:
//   mkdir /tmp/espeak && cd /tmp/espeak && npm i @diffusionstudio/piper-wasm@1.0.0 @diffusionstudio/vits-web@1.0.3
//   node scripts/gen-espeak-vi-reference.mjs /tmp/espeak
// (vits-web chứa đoạn mã nạp piper_phonemize.wasm; piper-wasm chứa espeak-ng đã biên dịch sang WASM.)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'tests/fixtures/espeak-vi-reference.json');
const VOICE = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/core/tts/vi_VN-csa-voice-piper-v3-medium.onnx.json'), 'utf8'));
const VI = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/i18n/vi.json'), 'utf8'));

const TONES = ['', '̀', '́', '̉', '̃', '̣'];
const STOPS = ['c', 'ch', 'p', 't'];
const RHYMES = `a ai ao au ay ac ach am an ang anh ap at ăc ăm ăn ăng ăp ăt âc âm ân âng âp ât âu ây
e eo ec em en eng ep et ê êch êm ên ênh êp êt êu i ia ich im in inh ip it iu iêc iêm iên iêng iêp iêt iêu
o oc oi om on ong op ot ooc oong ô ôc ôi ôm ôn ông ôp ôt ơ ơi ơm ơn ơp ơt u ua uc ui um un ung up ut
uôc uôi uôm uôn uông uôt ư ưa ưc ưi ưm ưn ưng ưt ưu ươc ươi ươm ươn ương ươp ươt ươu
oa oac oach oai oam oan oang oanh oap oat oay oăc oăm oăn oăng oăt oe oen oet oeo
uân uâng uât uây uê uênh uêch uy uych uyn uynh uyt uyu uya uyên uyêt uơ`.split(/\s+/);
const GRID_ONSETS = ['', 'b', 't', 'th', 'ng', 'kh'];
const ALL_ONSETS = ['b', 'c', 'ch', 'd', 'đ', 'g', 'gi', 'h', 'k', 'kh', 'l', 'm', 'n', 'ng', 'nh', 'p', 'ph', 'qu', 'r', 's', 't', 'th', 'tr', 'v', 'x'];
const ONSET_RHYMES = ['a', 'i', 'e', 'ê', 'o', 'ô', 'ơ', 'u', 'ư', 'an', 'inh', 'ươn', 'iêt', 'oan', 'uyên', 'ay', 'âu'];
const FUNCTION_WORDS = `ở ra vào cùng lại đi rằng thế hay cũng rất đều chỉ có về theo sau trước trong ngoài trên dưới giữa bằng do này kia
đó ấy nào gì ai đâu sao bao mấy ít một từng cả tất rồi thôi đây vậy hơn nhất lên xuống qua bên tại nữa mới vừa chính đúng chúng ta tôi
em anh chị họ nó bạn mình ạ nhé à ơi chứ đấy hả nhỉ vâng dạ chăng chớ hãy đừng lần thật luôn hết ngay`.split(/\s+/);
/** Âm tiết lưới không có thật mà espeak đọc lệch (bỏ khỏi dữ liệu chuẩn). */
const GRID_ARTIFACTS = new Set(['gii', 'ginh', 'giuyên', 'qui', 'quinh', 'giêt']);
const FILLS = ['ba mươi', 'lá khỏe', 'bảy mươi hai phẩy hai phần trăm', 'Lớp một', 'gỉ sắt', 'mười hai', 'đốm góc', 'năm mươi'];
const EXTRA_SENTENCES = [
  'Dự án này dạy máy nhận biết ba loại lá đậu: lá khỏe, lá bị gỉ sắt và lá bị đốm góc.',
  'Mỗi lớp có ba mươi ảnh. Hai mươi bốn ảnh dùng để huấn luyện, sáu ảnh để kiểm tra.',
  'Lớp gỉ sắt khó nhất: máy chỉ nhận ra một nửa số ảnh, thường nhầm sang đốm góc.',
  'Máy đoán gì? Lá khỏe! Ảnh lạ – rất khó.',
];

const unique = (items) => [...new Set(items)];
const strings = (node) => (typeof node === 'string' ? [node] : Object.values(node ?? {}).flatMap(strings));

/** Đặt dấu thanh kiểu cũ (giống vi.json: "hòa", "thủy"). */
function markTone(rhyme, tone) {
  if (tone === '') return rhyme;
  const vowels = [...rhyme].map((ch, i) => ('aăâeêioôơuưy'.includes(ch) ? i : -1)).filter((i) => i >= 0);
  const hat = vowels.filter((i) => 'ăâêôơư'.includes(rhyme[i]));
  let at;
  if (hat.length > 0) at = hat.at(-1);
  else if (/(c|ch|p|t|m|n|ng|nh)$/.test(rhyme) || vowels.length === 1) at = vowels.length <= 2 && !/^(ia|ua|ưa)/.test(rhyme) ? vowels.at(-1) : vowels[1];
  else at = vowels.length === 2 ? vowels[0] : vowels[1];
  return (rhyme.slice(0, at + 1) + tone + rhyme.slice(at + 1)).normalize('NFC');
}

function gridSyllables() {
  const out = [];
  for (const rhyme of RHYMES) {
    const tones = STOPS.some((s) => rhyme.endsWith(s)) ? [TONES[2], TONES[5]] : TONES;
    for (const tone of tones) {
      for (const base of GRID_ONSETS) {
        const onset = base === 'ng' && 'iêey'.includes(rhyme[0]) ? 'ngh' : base;
        if (onset === '' && /^u[yâêơ]/.test(rhyme)) continue;
        out.push(onset + markTone(rhyme, tone));
      }
    }
  }
  for (const base of ALL_ONSETS) {
    for (let rhyme of ONSET_RHYMES) {
      let onset = base;
      if (['c', 'g', 'ng'].includes(base) && 'ieêy'.includes(rhyme[0])) onset = { c: 'k', g: 'gh', ng: 'ngh' }[base];
      if (base === 'k' && !'ieêy'.includes(rhyme[0])) continue;
      if (base === 'qu' && 'ou'.includes(rhyme[0])) continue;
      if (base === 'qu' && rhyme.startsWith('uy')) rhyme = rhyme.slice(1);
      if (base === 'gi' && rhyme[0] === 'i') rhyme = rhyme.slice(1) || 'i';
      out.push(onset + rhyme);
    }
  }
  return out;
}

function appWords() {
  const words = strings(VI).flatMap((s) => s.replace(/\{\{[^}]*\}\}/g, ' ').normalize('NFC').match(/[^\P{L}_]+/gu) ?? []);
  return unique(words.map((w) => w.toLowerCase())).sort();
}

function lectureSentences() {
  const lines = strings(VI.lecture).map((s, i) => {
    let k = 0;
    return s.replace(/\{\{[^}]*\}\}/g, () => FILLS[(i + ++k) % FILLS.length]).replace(/\n/g, ' ').trim();
  });
  return unique([...lines.filter((t) => !/\d/.test(t) && t.split(/\s+/).length >= 3), ...EXTRA_SENTENCES]);
}

/** Câu → các câu âm vị đúng như mô hình nhận (tách theo ^…$ trong dãy id). */
async function espeak(createPiperPhonemize, wasmDir, text) {
  const outs = [];
  const mod = await createPiperPhonemize({
    print: (line) => outs.push(JSON.parse(line)),
    printErr: (line) => console.error('espeak:', line),
    locateFile: (f) => path.join(wasmDir, f.endsWith('.wasm') ? 'piper_phonemize.wasm' : 'piper_phonemize.data'),
  });
  mod.callMain(['-l', VOICE.espeak.voice, '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data']);
  const symbols = new Map(Object.entries(VOICE.phoneme_id_map).map(([symbol, [id]]) => [id, symbol]));
  return outs
    .flatMap((o) => o.phoneme_ids)
    .map((id) => symbols.get(id))
    .join('')
    .split('$')
    .filter((s) => s !== '')
    .map((s) => s.replace('^', '').replaceAll('_', ''));
}

/** Từ đơn mà espeak đọc như tiếng Việt (không phải tiếng Anh, không đánh vần). */
function isVietnameseReading(phonemes) {
  if (phonemes.length !== 1 || phonemes[0].includes(' ') || /[ɪʊʌɒɹɡðʐʒθæ]/u.test(phonemes[0])) return false;
  return !phonemes[0].replaceAll('aː', '').replaceAll('əː', '').includes('ː');
}

async function main() {
  const dir = process.argv[2];
  if (!dir) throw new Error('Thiếu thư mục cài piper-wasm và vits-web (xem đầu tệp).');
  const modules = path.join(path.resolve(dir), 'node_modules/@diffusionstudio');
  const wasmDir = path.join(modules, 'piper-wasm/build');
  const vitsDist = path.join(modules, 'vits-web/dist');
  const glueFile = fs.readdirSync(vitsDist).find((f) => /^piper-.*\.js$/.test(f));
  // Đoạn mã Emscripten gọi require/__dirname: chép sang .mjs có sẵn hai biến này để chạy được trong Node.
  const glue = path.join(path.resolve(dir), 'piper-glue.mjs');
  const shim = "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); const __dirname = import.meta.dirname;\n";
  fs.writeFileSync(glue, shim + fs.readFileSync(path.join(vitsDist, glueFile), 'utf8'));
  const { createPiperPhonemize } = await import(pathToFileURL(glue).href);

  const syllables = {};
  for (const word of unique([...gridSyllables(), ...appWords(), ...FUNCTION_WORDS])) {
    if (GRID_ARTIFACTS.has(word) || !/^\p{Script=Latin}+$/u.test(word)) continue;
    const phonemes = await espeak(createPiperPhonemize, wasmDir, word);
    if (isVietnameseReading(phonemes)) syllables[word] = phonemes[0];
  }
  const sentences = [];
  for (const text of lectureSentences()) sentences.push([text, await espeak(createPiperPhonemize, wasmDir, text)]);
  const reference = {
    generator: 'espeak-ng (piper-phonemize 1.x WASM, voice vi) qua scripts/gen-espeak-vi-reference.mjs',
    syllables: Object.entries(syllables).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    sentences,
  };
  fs.writeFileSync(OUT, JSON.stringify(reference, null, 0).replace(/\],\[/g, '],\n['));
  console.log(`${reference.syllables.length} âm tiết, ${sentences.length} câu → ${path.relative(ROOT, OUT)}`);
}

await main();
