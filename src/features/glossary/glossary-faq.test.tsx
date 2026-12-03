import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import vi from '@/i18n/vi.json';
import en from '@/i18n/en.json';
import { findLesson } from '@/content/lessons';
import { isPlaygroundAlgo } from '@/features/playground/catalog';
import { FAQ_ITEMS } from '@/features/faq/faq-catalog';
import { jsonLdFor } from '@/app/seo/json-ld';
import { pageForPath } from '@/app/seo/pages';
import { createTranslator } from '@/app/seo/translate';
import { TermText } from '@/ui/term/TermText';
import { render } from '@testing-library/react';
import { createTestRepository, renderApp } from '../../../tests/setup/render';
import { GLOSSARY_GROUPS, glossaryTermIds, TERM_ANCHORS, TERM_LINKS } from './glossary-catalog';

const ANCHOR = /^[a-z0-9-]+$/;

describe('danh mục thuật ngữ', () => {
  test.each([
    ['vi', vi],
    ['en', en],
  ] as const)('mọi thuật ngữ trong bảng (%s) thuộc đúng một nhóm', (_lang, dict) => {
    expect(glossaryTermIds().sort()).toEqual(Object.keys(dict.glossary.terms).sort());
    expect(new Set(glossaryTermIds()).size).toBe(glossaryTermIds().length);
  });

  test('mỗi thuật ngữ có neo riêng, chữ thường không dấu, không trùng', () => {
    const anchors = glossaryTermIds().map((id) => TERM_ANCHORS[id]);
    for (const a of anchors) expect(a).toMatch(ANCHOR);
    expect(new Set(anchors).size).toBe(anchors.length);
  });

  test('"Gặp ở đâu" trỏ tới trang có thật', () => {
    for (const id of glossaryTermIds()) {
      const links = TERM_LINKS[id] ?? [];
      expect(links.length, id).toBeGreaterThan(0);
      for (const link of links) {
        if (link.kind === 'algo') expect(isPlaygroundAlgo(link.algo)).toBe(true);
        if (link.kind === 'lesson') expect(findLesson(link.lessonId), id).toBeDefined();
      }
    }
  });
});

describe('danh mục hỏi đáp', () => {
  test.each([
    ['vi', vi],
    ['en', en],
  ] as const)('mỗi câu (%s) có hỏi và đáp, đúng số câu trong nội dung', (_lang, dict) => {
    const items = dict.faq.items as Record<string, { q: string; a: string }>;
    expect(FAQ_ITEMS.map((i) => i.id).sort()).toEqual(Object.keys(items).sort());
    for (const { id } of FAQ_ITEMS) {
      expect(items[id]!.q).toMatch(/\?$/);
      expect(items[id]!.a.length).toBeGreaterThan(40);
    }
  });

  test('neo không trùng, chữ thường không dấu', () => {
    for (const { anchor } of FAQ_ITEMS) expect(anchor).toMatch(ANCHOR);
    expect(new Set(FAQ_ITEMS.map((i) => i.anchor)).size).toBe(FAQ_ITEMS.length);
  });
});

describe('dữ liệu có cấu trúc', () => {
  const t = createTranslator(vi);

  test('Thuật ngữ: DefinedTermSet có đủ thuật ngữ, mỗi thuật ngữ có địa chỉ neo', () => {
    const graph = jsonLdFor(pageForPath('/thuat-ngu', t)!, 'LUP Machine', 'vi')['@graph'] as Array<Record<string, unknown>>;
    const set = graph.find((g) => g['@type'] === 'DefinedTermSet') as { hasDefinedTerm: Array<{ name: string; url: string }> };
    expect(set.hasDefinedTerm).toHaveLength(glossaryTermIds().length);
    expect(set.hasDefinedTerm).toContainEqual(expect.objectContaining({ name: 'Quá khớp (học thuộc)', url: 'https://vantupham.github.io/lupmachine/thuat-ngu/#qua-khop' }));
  });

  test('Hỏi đáp: FAQPage có đủ câu hỏi và câu trả lời', () => {
    const graph = jsonLdFor(pageForPath('/hoi-dap', t)!, 'LUP Machine', 'vi')['@graph'] as Array<Record<string, unknown>>;
    const faq = graph.find((g) => g['@type'] === 'FAQPage') as { mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }> };
    expect(faq.mainEntity).toHaveLength(FAQ_ITEMS.length);
    expect(faq.mainEntity[1]).toMatchObject({ name: 'Có mất phí không?', acceptedAnswer: { text: expect.stringContaining('miễn phí') } });
  });
});

describe('hai trang mới trong ứng dụng', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('vi');
  });

  test('Thuật ngữ: 4 nhóm, đủ thuật ngữ, mỗi thuật ngữ có neo và "Gặp ở đâu"', () => {
    renderApp('/thuat-ngu', createTestRepository().repository);
    expect(screen.getByRole('heading', { level: 1, name: 'Thuật ngữ học máy' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(GLOSSARY_GROUPS.map((g) => vi.glossaryPage.groups[g.id]));
    expect(document.querySelectorAll('dt')).toHaveLength(glossaryTermIds().length);
    const overfit = document.getElementById('qua-khop')!;
    expect(within(overfit).getByText('Quá khớp (học thuộc)')).toBeInTheDocument();
    expect(within(overfit).getByRole('link', { name: 'Cây quyết định' })).toHaveAttribute('href', '/thu-nghiem/cay-quyet-dinh');
  });

  test('Hỏi đáp: đủ câu hỏi, mỗi câu có neo', () => {
    renderApp('/hoi-dap', createTestRepository().repository);
    expect(screen.getByRole('heading', { level: 1, name: 'Hỏi đáp về LUP Machine' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(FAQ_ITEMS.length);
    expect(within(document.getElementById('mien-phi')!).getByText(/miễn phí, mã nguồn mở/)).toBeInTheDocument();
  });

  test('chân trang có liên kết Thuật ngữ và Hỏi đáp', () => {
    renderApp('/', createTestRepository().repository);
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'Thuật ngữ' })).toHaveAttribute('href', '/thuat-ngu');
    expect(within(footer).getByRole('link', { name: 'Hỏi đáp' })).toHaveAttribute('href', '/hoi-dap');
  });

  test('ô giải thích thuật ngữ có liên kết tới đúng neo trên trang Thuật ngữ', async () => {
    render(<TermText text="Mô hình bị quá khớp." />);
    await userEvent.click(screen.getByRole('button', { name: /quá khớp/ }));
    expect(screen.getByRole('link', { name: 'Xem tất cả thuật ngữ' })).toHaveAttribute('href', '/thuat-ngu/#qua-khop');
  });
});
