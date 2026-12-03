import vi from '@/i18n/vi.json';
import { escapeHtml, renderPageHtml, scriptJson, type HeadOptions } from './head';
import { jsonLdFor } from './json-ld';
import { pageForPath, publicPages, type PageMeta } from './pages';
import { absoluteUrl, SOCIAL_PROFILES } from './site';
import { createTranslator } from './translate';

const t = createTranslator(vi);
const OPTIONS: HeadOptions = { siteName: 'LUP Machine', lang: 'vi', locale: 'vi_VN', noscriptNote: 'Cần JavaScript.' };
const INDEX = `<!doctype html>
<html lang="vi">
  <head>
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'">
    <meta
      name="description"
      content="Mô tả chung."
    />
    <title>LUP Machine</title>
    <script type="module" crossorigin src="/lupmachine/assets/index.js"></script>
  </head>
  <body>
    <noscript>LUP Machine cần bật JavaScript để chạy.</noscript>
    <div id="root"></div>
  </body>
</html>`;

const page = (path: string): PageMeta => pageForPath(path, t)!;

function parse(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}

function jsonLdOf(doc: Document): { '@graph': Array<Record<string, unknown>> } {
  return JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!);
}

describe('HTML tĩnh của một trang', () => {
  test('thay tiêu đề, mô tả; thêm canonical, Open Graph, Twitter; giữ CSP và script ứng dụng', () => {
    const lesson = page('/bai-hoc/ai-hoc-nham');
    const doc = parse(renderPageHtml(INDEX, lesson, OPTIONS));
    expect(doc.title).toBe('AI học nhầm điều gì? – LUP Machine');
    expect(doc.querySelectorAll('meta[name="description"]')).toHaveLength(1);
    expect(doc.querySelector('meta[name="description"]')!.getAttribute('content')).toBe(lesson.description);
    expect(doc.querySelector('link[rel="canonical"]')!.getAttribute('href')).toBe('https://vantupham.github.io/lupmachine/bai-hoc/ai-hoc-nham/');
    expect(doc.querySelector('meta[property="og:url"]')!.getAttribute('content')).toBe(absoluteUrl(lesson.path));
    expect(doc.querySelector('meta[property="og:title"]')!.getAttribute('content')).toBe(lesson.title);
    expect(doc.querySelector('meta[property="og:locale"]')!.getAttribute('content')).toBe('vi_VN');
    expect(doc.querySelector('meta[name="twitter:site"]')!.getAttribute('content')).toBe('@lupmachine');
    expect(doc.querySelector('meta[property="og:image"]')!.getAttribute('content')).toBe('https://vantupham.github.io/lupmachine/og/bai-hoc--ai-hoc-nham.png');
    expect(doc.querySelector('meta[property="og:image:width"]')!.getAttribute('content')).toBe('1200');
    expect(doc.querySelector('meta[property="og:image:height"]')!.getAttribute('content')).toBe('630');
    expect(doc.querySelector('meta[name="twitter:card"]')!.getAttribute('content')).toBe('summary_large_image');
    expect(doc.querySelector('meta[name="twitter:image"]')!.getAttribute('content')).toBe('https://vantupham.github.io/lupmachine/og/bai-hoc--ai-hoc-nham.png');
    expect(doc.querySelector('meta[http-equiv="Content-Security-Policy"]')).not.toBeNull();
    expect(doc.querySelector('script[type="module"]')!.getAttribute('src')).toBe('/lupmachine/assets/index.js');
    expect(doc.querySelector('#root')).not.toBeNull();
  });

  test('<noscript> có tiêu đề, mô tả và liên kết đầy đủ tới trang con', () => {
    const html = renderPageHtml(INDEX, page('/bai-hoc'), OPTIONS);
    const noscript = /<noscript>([\s\S]*?)<\/noscript>/.exec(html)![1]!;
    const inner = parse(noscript);
    expect(inner.querySelector('h1')!.textContent).toBe('Bài học');
    expect([...inner.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toContain('https://vantupham.github.io/lupmachine/bai-hoc/ai-hoc-nham/');
    expect(noscript).toContain('Cần JavaScript.');
  });

  test('trang thuật toán: <noscript> có phần giải thích "là gì?" (cho máy tìm kiếm không chạy JavaScript)', () => {
    const html = renderPageHtml(INDEX, page('/thu-nghiem/gradient-descent'), OPTIONS);
    const noscript = /<noscript>([\s\S]*?)<\/noscript>/.exec(html)![1]!;
    expect(noscript).toContain('<h2>Gradient descent là gì?</h2>');
    expect(noscript).toContain('xuống núi trong sương mù');
  });

  test('thoát ký tự HTML trong nội dung', () => {
    expect(escapeHtml(`a"b<c>&'`)).toBe('a&quot;b&lt;c&gt;&amp;&#39;');
    const tricky: PageMeta = { ...page('/gioi-thieu'), title: 'X "<script>"', description: 'a </script> b'.padEnd(80, '.') };
    const html = renderPageHtml(INDEX, tricky, OPTIONS);
    expect(html).not.toContain('<script>"');
    expect(html).not.toMatch(/a <\/script> b/);
    expect(scriptJson({ x: '</script>' })).toBe('{"x":"\\u003c/script>"}');
  });

  test('báo lỗi nếu index.html thiếu chỗ cần thay', () => {
    expect(() => renderPageHtml('<html><head></head><body></body></html>', page('/'), OPTIONS)).toThrow(/<title>/);
    expect(() => renderPageHtml(INDEX.replace(/<noscript>.*<\/noscript>/, ''), page('/'), OPTIONS)).toThrow(/noscript/);
  });
});

describe('JSON-LD', () => {
  test('trang chủ: tổ chức (sameAs các kênh @lupmachine) và ứng dụng giáo dục miễn phí', () => {
    const doc = parse(renderPageHtml(INDEX, page('/'), OPTIONS));
    const [org, app] = jsonLdOf(doc)['@graph'];
    expect(org).toMatchObject({ '@type': 'Organization', name: 'LUP Machine', sameAs: SOCIAL_PROFILES });
    expect(SOCIAL_PROFILES.filter((u) => u.includes('lupmachine'))).toHaveLength(SOCIAL_PROFILES.length);
    expect(app).toMatchObject({ '@type': 'WebApplication', applicationCategory: 'EducationalApplication', isAccessibleForFree: true, inLanguage: 'vi' });
  });

  test('bài học: breadcrumb 3 bậc và tài nguyên học tập CC BY 4.0 có thời lượng', () => {
    const lesson = page('/bai-hoc/ai-hoc-nham');
    const [crumbs, resource] = jsonLdFor(lesson, 'LUP Machine', 'vi')['@graph'] as Array<Record<string, unknown>>;
    expect(crumbs).toMatchObject({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { position: 1, name: 'Trang chủ', item: 'https://vantupham.github.io/lupmachine/' },
        { position: 2, name: 'Bài học', item: 'https://vantupham.github.io/lupmachine/bai-hoc/' },
        { position: 3, name: lesson.name, item: absoluteUrl(lesson.path) },
      ],
    });
    expect(resource).toMatchObject({ publisher: { '@type': 'Organization', name: 'LUP Machine', url: 'https://vantupham.github.io/lupmachine/' } });
    expect(resource).toMatchObject({ '@type': 'LearningResource', learningResourceType: 'lesson plan', license: 'https://creativecommons.org/licenses/by/4.0/', timeRequired: `PT${lesson.learning!.minutes}M` });
  });

  test('trang mục (Đạo đức AI) chỉ có breadcrumb; thuật toán là mô phỏng tương tác, không ghi giấy phép CC', () => {
    expect(jsonLdFor(page('/dao-duc'), 'LUP Machine', 'vi')['@graph']).toHaveLength(1);
    const [, sim] = jsonLdFor(page('/thu-nghiem/knn'), 'LUP Machine', 'vi')['@graph'] as Array<Record<string, unknown>>;
    expect(sim).toMatchObject({ learningResourceType: 'interactive simulation' });
    expect(sim).not.toHaveProperty('license');
  });

  test('mọi trang đều sinh được HTML hợp lệ', () => {
    for (const p of publicPages(t)) {
      const doc = parse(renderPageHtml(INDEX, p, OPTIONS));
      expect(doc.title).toBe(p.title);
      expect(() => jsonLdOf(doc)).not.toThrow();
    }
  });
});
