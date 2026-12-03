import vi from '@/i18n/vi.json';
import { publicPages } from './pages';
import { absoluteUrl } from './site';
import { renderSitemap, SITEMAP_FILE } from './sitemap';
import { createTranslator } from './translate';

const pages = publicPages(createTranslator(vi));

function locs(xml: string): string[] {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  expect(doc.querySelector('parsererror')).toBeNull();
  return [...doc.getElementsByTagName('loc')].map((el) => el.textContent ?? '');
}

describe('sitemap.xml', () => {
  test('XML hợp lệ theo chuẩn sitemaps.org, mỗi trang công khai một <loc> đúng địa chỉ canonical', () => {
    const xml = renderSitemap(pages);
    expect(SITEMAP_FILE).toBe('sitemap.xml');
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    expect(locs(xml)).toEqual(pages.map((p) => absoluteUrl(p.path)));
  });

  test('có trang Mô hình (/studio/) nhưng không có trang dự án của học sinh (/studio/<id>/)', () => {
    const all = locs(renderSitemap(pages));
    expect(all).toContain('https://vantupham.github.io/lupmachine/studio/');
    expect(all.filter((u) => /\/studio\/[^/]+\//.test(u))).toEqual([]);
  });

  test('thoát ký tự đặc biệt trong địa chỉ', () => {
    const xml = renderSitemap([{ ...pages[0]!, path: "/a&b'c" }]);
    expect(xml).toContain('<loc>https://vantupham.github.io/lupmachine/a&amp;b&apos;c/</loc>');
  });
});
