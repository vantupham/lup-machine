import { screen, within } from '@testing-library/react';
import i18n from '@/i18n';
import vi from '@/i18n/vi.json';
import en from '@/i18n/en.json';
import { findLesson } from '@/content/lessons';
import { algoPath } from '@/app/paths';
import { createTestRepository, renderApp } from '../../../tests/setup/render';
import { isPlaygroundAlgo, PLAYGROUND_ALGOS } from './catalog';
import { EXPLAINER_LINKS } from './explainer-links';

interface Explainer {
  title: string;
  whatIs: string;
  how: string[];
  analogy: string;
  tryIt: string[];
  strengths: string[];
  weaknesses: string[];
  next: string;
}

type Dict = typeof vi;

const explainerOf = (dict: Dict, algo: string): Explainer =>
  (dict.playground.algos as unknown as Record<string, { explainer: Explainer }>)[algo]!.explainer;

/** Mọi chuỗi giao diện của trang Thuật toán, trừ chính phần giải thích. */
function uiStrings(dict: Dict): string[] {
  const out: string[] = [];
  const walk = (node: unknown, inExplainer: boolean): void => {
    if (typeof node === 'string') {
      if (!inExplainer) out.push(node);
    } else if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) walk(v, inExplainer || k === 'explainer');
    }
  };
  walk(dict.playground, false);
  return out;
}

const allText = (e: Explainer): string => [e.title, e.whatIs, ...e.how, e.analogy, ...e.tryIt, ...e.strengths, ...e.weaknesses, e.next].join(' ');

describe.each([
  ['vi', vi],
  ['en', en],
] as const)('nội dung giải thích (%s)', (_lang, dict) => {
  const ui = uiStrings(dict);

  test.each(PLAYGROUND_ALGOS)('%s: đủ mục, độ dài hợp lý', (algo) => {
    const e = explainerOf(dict, algo);
    expect(e.title).toMatch(/\?$/);
    expect(e.how.length).toBeGreaterThanOrEqual(3);
    expect(e.tryIt.length).toBeGreaterThanOrEqual(3);
    expect(e.strengths.length).toBeGreaterThanOrEqual(1);
    expect(e.weaknesses.length).toBeGreaterThanOrEqual(1);
    const words = allText(e).split(/\s+/).length;
    expect(words).toBeGreaterThanOrEqual(220);
    expect(words).toBeLessThanOrEqual(700);
  });

  test.each(PLAYGROUND_ALGOS)('%s: mọi **tên nút** khớp đúng chữ trên trang', (algo) => {
    const e = explainerOf(dict, algo);
    for (const item of allText(e).split('**').length % 2 === 1 ? e.tryIt : ['** lẻ: thiếu dấu đóng']) {
      const labels = [...item.matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1]!);
      for (const label of labels) {
        expect(ui.some((s) => s === label || s.startsWith(`${label} `) || s.startsWith(`${label} (`)), `${algo}: "${label}"`).toBe(true);
      }
    }
    // Chỉ "Thử ngay" mới in đậm tên nút; các mục khác là chữ thường.
    expect([e.whatIs, ...e.how, e.analogy, ...e.strengths, ...e.weaknesses, e.next].join(' ')).not.toContain('**');
  });
});

describe('liên kết "Xem tiếp"', () => {
  test.each(PLAYGROUND_ALGOS)('%s: trỏ tới trang có thật, không tự trỏ về chính nó', (algo) => {
    expect(EXPLAINER_LINKS[algo].length).toBeGreaterThan(0);
    for (const link of EXPLAINER_LINKS[algo]) {
      if (link.kind === 'algo') {
        expect(isPlaygroundAlgo(link.algo)).toBe(true);
        expect(link.algo).not.toBe(algo);
      }
      if (link.kind === 'lesson') expect(findLesson(link.lessonId)).toBeDefined();
    }
  });
});

describe('phần giải thích trên trang thuật toán', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('vi');
  });

  test('hiện mở sẵn: tiêu đề "là gì?", các bước, tên nút in đậm, liên kết xem tiếp', () => {
    renderApp(algoPath('knn'), createTestRepository().repository);
    const section = screen.getByRole('region', { name: 'k-NN là gì?' });
    expect(within(section).getByRole('heading', { level: 3, name: 'Máy làm thế nào?' })).toBeInTheDocument();
    expect(within(section).getAllByRole('listitem').length).toBeGreaterThan(8);
    expect(within(section).getByText('Đặt điểm cần đoán', { selector: 'strong' })).toBeInTheDocument();
    expect(within(section).getByRole('link', { name: 'Phân cụm k-means' })).toHaveAttribute('href', '/thu-nghiem/phan-cum-k-means');
    expect(within(section).getByRole('link', { name: 'Mô hình' })).toHaveAttribute('href', '/studio');
    expect(within(section).getByRole('link', { name: 'Dạy máy phân biệt hình' })).toHaveAttribute('href', '/bai-hoc/day-may-phan-biet-hinh');
  });

  test('tiếng Anh', async () => {
    await i18n.changeLanguage('en');
    renderApp(algoPath('gradient-descent'), createTestRepository().repository);
    expect(screen.getByRole('region', { name: 'What is gradient descent?' })).toBeInTheDocument();
    expect(screen.getByText('Bowl', { selector: 'strong' })).toBeInTheDocument();
    await i18n.changeLanguage('vi');
  });
});
