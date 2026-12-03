import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useInRouterContext } from 'react-router-dom';
import { PATHS } from '@/app/paths';
import { TERM_ANCHORS } from '@/features/glossary/glossary-catalog';
import type { TFunction } from 'i18next';
import { buildTermMatcher, splitTerms } from './find-terms';

interface GlossaryEntry {
  readonly match: string;
  readonly name: string;
  readonly def: string;
  readonly example: string;
}

interface Glossary {
  readonly entries: Readonly<Record<string, GlossaryEntry>>;
  readonly matcher: ReturnType<typeof buildTermMatcher>;
}

/** Bảng thuật ngữ và biểu thức tìm của mỗi ngôn ngữ chỉ dựng một lần cho cả trang. */
const glossaryCache = new Map<string, Glossary>();

function loadGlossary(t: TFunction, language: string): Glossary {
  const cached = glossaryCache.get(language);
  if (cached) return cached;
  const value: unknown = t('glossary.terms', { returnObjects: true });
  const entries = value !== null && typeof value === 'object' ? (value as Record<string, GlossaryEntry>) : {};
  const glossary = { entries, matcher: buildTermMatcher(Object.entries(entries).map(([id, e]) => ({ id, match: e.match }))) };
  // Chưa nạp được bản dịch thì đừng nhớ bảng rỗng.
  if (Object.keys(entries).length > 0) glossaryCache.set(language, glossary);
  return glossary;
}

/**
 * Đoạn chữ có thuật ngữ được gạch chân chấm: bấm vào thì hiện định nghĩa một câu và ví dụ.
 * Mỗi thuật ngữ chỉ gạch ở lần xuất hiện đầu tiên trong đoạn.
 */
export function TermText({ text }: { readonly text: string }) {
  const { t, i18n } = useTranslation();
  const glossary = loadGlossary(t, i18n.language);
  const parts = useMemo(() => splitTerms(text, glossary.matcher), [text, glossary]);
  return (
    <>
      {parts.map((part, i) => {
        const entry = part.kind === 'term' ? glossary.entries[part.id] : undefined;
        return entry && part.kind === 'term' ? <Term key={i} termId={part.id} text={part.text} entry={entry} /> : part.text;
      })}
    </>
  );
}

/** Nút thuật ngữ kiểu "toggletip": bấm để mở/đóng, Esc hoặc bấm ra ngoài để đóng. */
function Term({ termId, text, entry }: { readonly termId: string; readonly text: string; readonly entry: GlossaryEntry }) {
  const { t } = useTranslation();
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  /** Nút nằm ở nửa phải màn hình thì ô giải thích mọc sang trái để khỏi tràn mép. */
  const [alignRight, setAlignRight] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [isOpen]);

  const toggle = () => {
    const rect = rootRef.current?.getBoundingClientRect();
    setAlignRight(rect !== undefined && rect.left > window.innerWidth / 2);
    setIsOpen(!isOpen);
  };

  return (
    <span ref={rootRef} className="relative inline">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={id}
        aria-label={t('glossary.open', { term: text })}
        onClick={toggle}
        className="cursor-help rounded-sm underline decoration-dotted decoration-1 underline-offset-[3px] hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
      >
        {text}
      </button>
      {/* Vùng thông báo luôn có mặt (có hộp thật) để trình đọc màn hình đọc nội dung khi mở. */}
      <span id={id} role="status" className={`absolute top-full z-40 mt-1 block ${alignRight ? 'right-0' : 'left-0'}`}>
        {isOpen && (
          <span className="block w-max max-w-[min(20rem,calc(100vw-2rem))] rounded border border-rule bg-paper p-2.5 text-left text-sm font-normal normal-case text-ink shadow-lg">
            <span className="block font-semibold">{entry.name}</span>
            <span className="block">{entry.def}</span>
            <span className="mt-1 block text-muted">
              {t('glossary.example')}: {entry.example}
            </span>
            <GlossaryLink anchor={TERM_ANCHORS[termId]} />
          </span>
        )}
      </span>
    </span>
  );
}

/** Liên kết tới trang Thuật ngữ (đúng neo của thuật ngữ). Ngoài bộ định tuyến (kiểm thử riêng lẻ) thì dùng thẻ <a> thường. */
function GlossaryLink({ anchor }: { readonly anchor: string | undefined }) {
  const { t } = useTranslation();
  const inRouter = useInRouterContext();
  const hash = anchor ? `#${anchor}` : '';
  const className = 'mt-1.5 block text-primary underline';
  return inRouter ? (
    <Link to={`${PATHS.glossary}${hash}`} className={className}>
      {t('glossaryPage.allTerms')}
    </Link>
  ) : (
    <a href={`${import.meta.env.BASE_URL}${PATHS.glossary.slice(1)}/${hash}`} className={className}>
      {t('glossaryPage.allTerms')}
    </a>
  );
}
