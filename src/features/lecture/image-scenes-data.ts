/** Cảnh Bước 1 (Dữ liệu) và Bước 2 (Kiểm tra dữ liệu) của video bài giảng Studio ảnh. */
import { IMBALANCE_RATIO_THRESHOLD, MIN_SAMPLES_PER_CLASS } from '@/core/data/quality-checks';
import { NEAR_DUPLICATE_MAX_BITS } from '@/core/data/deep-checks';
import type { LectureScene, NarrationLine } from './lecture-script';
import { DUPLICATE_EXAMPLES, IMAGE_SIDE, PIXEL_PATCH } from './image-lecture-types';
import { K, scene, type Ctx } from './scene-context';

export function dataScene(ctx: Ctx): LectureScene {
  const { f, input } = ctx;
  const classes = input.classNames.map((name, i) => ({ name, train: input.counts[i]?.train ?? 0, test: input.counts[i]?.test ?? 0 }));
  const train = classes.reduce((s, c) => s + c.train, 0);
  const test = classes.reduce((s, c) => s + c.test, 0);
  return scene(
    ctx,
    'data',
    [
      f.line(`${K}.data.total`, { total: f.count(train + test), train: f.count(train), test: f.count(test) }),
      ...classes.map((c) => f.line(`${K}.data.perClass`, { name: c.name, train: f.count(c.train), test: f.count(c.test) })),
      test === 0 ? f.line(`${K}.data.noTest`) : input.level === 'explore' && f.line(`${K}.data.why`),
    ],
    { kind: 'data', classes, thumbs: ctx.thumbs },
  );
}

/** Bước 1: máy không thấy chiếc lá, chỉ thấy bảng số 224 × 224 × 3. */
export function pixelsScene(ctx: Ctx): LectureScene {
  const { f, input } = ctx;
  const times = f.term('×', 'nhân');
  const origin = Math.round((IMAGE_SIDE - PIXEL_PATCH) / 2);
  return scene(
    ctx,
    'pixels',
    [
      f.line(`${K}.pixels.grid`, { side: f.count(IMAGE_SIDE), times }),
      f.line(`${K}.pixels.numbers`, { numbers: f.count(IMAGE_SIDE * IMAGE_SIDE * 3) }),
      input.level === 'expert' && f.line(`${K}.pixels.patch`, { patch: f.count(PIXEL_PATCH), times }),
    ],
    { kind: 'pixels', imageId: ctx.featured, side: IMAGE_SIDE, patch: { x: origin, y: origin, size: PIXEL_PATCH } },
  );
}

interface QualityRow {
  readonly ok: boolean;
  readonly line: NarrationLine;
}

/** Bốn quy tắc của trợ lý soát dữ liệu ở Studio (cùng ngưỡng), tính trên số ảnh thật. */
function qualityRows(ctx: Ctx): QualityRow[] {
  const { f, input } = ctx;
  const classes = input.classNames.map((name, i) => ({ name, train: input.counts[i]?.train ?? 0, test: input.counts[i]?.test ?? 0 }));
  const rows: QualityRow[] = [{ ok: classes.length >= 2, line: f.line(`${K}.quality.classes`, { count: f.count(classes.length) }) }];
  const fewest = [...classes].sort((a, b) => a.train - b.train)[0];
  const most = [...classes].sort((a, b) => b.train - a.train)[0];
  if (fewest) {
    const ok = fewest.train >= MIN_SAMPLES_PER_CLASS;
    // Đạt thì nói chung cho mọi lớp; chưa đạt thì nêu đúng lớp thiếu ảnh.
    const params = { name: fewest.name, count: f.count(fewest.train), minimum: f.count(MIN_SAMPLES_PER_CLASS) };
    rows.push({ ok, line: f.line(ok ? `${K}.quality.samplesAll` : `${K}.quality.samples`, params) });
  }
  // Như trợ lý trong Studio: so cân bằng giữa các lớp CÓ ảnh (lớp rỗng đã bị dòng trên báo).
  const filled = classes.filter((c) => c.train > 0);
  const smallest = [...filled].sort((a, b) => a.train - b.train)[0];
  if (smallest && most && filled.length >= 2) {
    const ratio = most.train / smallest.train;
    // Tỉ lệ vượt ngưỡng mà làm tròn 1 chữ số lại bằng ngưỡng (2,04 → "2,0") thì hiện 2 chữ số.
    const digits = ratio > IMBALANCE_RATIO_THRESHOLD && Number(ratio.toFixed(1)) <= IMBALANCE_RATIO_THRESHOLD ? 2 : 1;
    rows.push({
      ok: ratio <= IMBALANCE_RATIO_THRESHOLD,
      line:
        most.train === smallest.train
          ? f.line(`${K}.quality.balanced`, { limit: f.count(IMBALANCE_RATIO_THRESHOLD) })
          : f.line(`${K}.quality.balance`, { big: most.name, small: smallest.name, ratio: f.decimal(ratio, digits), limit: f.count(IMBALANCE_RATIO_THRESHOLD) }),
    });
  }
  const withTest = classes.filter((c) => c.test > 0).length;
  rows.push({ ok: withTest === classes.length, line: f.line(`${K}.quality.test`, { done: f.count(withTest), total: f.count(classes.length) }) });
  return rows;
}

/** Bước 2: bảng đạt / chưa đạt của trợ lý soát dữ liệu. */
export function qualityScene(ctx: Ctx): LectureScene {
  const { f } = ctx;
  const rows = qualityRows(ctx);
  const failing = rows.filter((r) => !r.ok);
  return scene(
    ctx,
    'quality',
    [f.line(`${K}.quality.lead`, { count: f.count(rows.length) }), ...(failing.length === 0 ? [f.line(`${K}.quality.allOk`)] : failing.map((r) => r.line))],
    { kind: 'quality', rows: rows.map((r) => ({ ok: r.ok, text: r.line.display })) },
  );
}

/** Bước 2: soi kỹ từng ảnh, đặt các cặp ảnh gần trùng thật cạnh nhau (rò rỉ trước). */
export function dataCheckScene(ctx: Ctx): LectureScene | null {
  const { f, input } = ctx;
  const checks = input.dataChecks;
  if (!checks) return null;
  const pairs = [...checks.pairs].sort((a, b) => Number(b.isLeak) - Number(a.isLeak)).slice(0, DUPLICATE_EXAMPLES);
  return scene(
    ctx,
    'data-check',
    [
      checks.pairs.length === 0 && f.line(`${K}.check.ok`),
      checks.leakPairs > 0 && f.line(`${K}.check.leak`, { count: f.count(checks.leakPairs) }),
      checks.sameSplitPairs > 0 && f.line(`${K}.check.same`, { count: f.count(checks.sameSplitPairs) }),
      input.level === 'expert' && f.line(`${K}.check.how`, { bits: f.count(NEAR_DUPLICATE_MAX_BITS), times: f.term('×', 'nhân') }),
    ],
    { kind: 'data-check', sameSplitPairs: checks.sameSplitPairs, leakPairs: checks.leakPairs, pairs },
  );
}

/** Bước 2: độ sáng nền của từng ảnh Huấn luyện; máy có thể đi tắt bằng nền không? */
export function backgroundsScene(ctx: Ctx): LectureScene | null {
  const { f, input } = ctx;
  const checks = input.dataChecks;
  if (!checks || checks.borders.length === 0) return null;
  const values = input.classNames.map((_, i) => checks.borders.filter((b) => b.label === i).map((b) => Math.round(b.border)));
  const best = checks.background;
  const name = (i: number) => input.classNames[i] ?? '';
  return scene(
    ctx,
    'backgrounds',
    [
      f.line(`${K}.backgrounds.lead`),
      best?.isShortcut && f.line(`${K}.check.shortcut`, { a: name(best.a), b: name(best.b), percent: f.percent(best.accuracy, 0) }),
      best && !best.isShortcut && f.line(`${K}.backgrounds.noShortcut`, { a: name(best.a), b: name(best.b), percent: f.percent(best.accuracy, 0) }),
    ],
    { kind: 'backgrounds', classNames: input.classNames, values, best },
  );
}
