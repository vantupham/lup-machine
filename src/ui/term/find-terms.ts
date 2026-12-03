/** Một thuật ngữ trong bảng giải thích: các cách viết được nhận ra, cách nhau bằng "|". */
export interface TermPattern {
  readonly id: string;
  readonly match: string;
}

/** Một đoạn chữ sau khi tách: chữ thường, hoặc một thuật ngữ cần gạch chân. */
export type TextPart = { readonly kind: 'text'; readonly text: string } | { readonly kind: 'term'; readonly text: string; readonly id: string };

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Ghép mọi cách viết thành một biểu thức; cách viết dài thử trước để "batch size" thắng "batch". */
export function buildTermMatcher(terms: readonly TermPattern[]): { readonly regex: RegExp; readonly idOf: ReadonlyMap<string, string> } | null {
  const idOf = new Map<string, string>();
  for (const term of terms) {
    for (const form of term.match.split('|')) {
      const key = form.trim().toLocaleLowerCase();
      if (key !== '' && !idOf.has(key)) idOf.set(key, term.id);
    }
  }
  if (idOf.size === 0) return null;
  const forms = [...idOf.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp);
  // Không nằm giữa một chữ khác (chữ có dấu tiếng Việt cũng tính là chữ).
  const regex = new RegExp(`(?<![\\p{L}\\p{N}])(${forms.join('|')})(?![\\p{L}\\p{N}])`, 'giu');
  return { regex, idOf };
}

/**
 * Tách đoạn chữ, gạch chân lần xuất hiện ĐẦU TIÊN của mỗi thuật ngữ (lặp lại thì để nguyên
 * cho đỡ rối mắt). Thuật ngữ trong `skip` (đã gạch ở chỗ khác) cũng để nguyên.
 */
export function splitTerms(text: string, matcher: ReturnType<typeof buildTermMatcher>, skip: ReadonlySet<string> = new Set()): TextPart[] {
  if (!matcher || text === '') return [{ kind: 'text', text }];
  const parts: TextPart[] = [];
  const seen = new Set(skip);
  let last = 0;
  for (const m of text.matchAll(matcher.regex)) {
    const id = matcher.idOf.get(m[0].toLocaleLowerCase());
    if (id === undefined || seen.has(id)) continue;
    seen.add(id);
    const start = m.index;
    if (start > last) parts.push({ kind: 'text', text: text.slice(last, start) });
    parts.push({ kind: 'term', text: m[0], id });
    last = start + m[0].length;
  }
  if (last < text.length) parts.push({ kind: 'text', text: text.slice(last) });
  return parts;
}
