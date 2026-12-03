/** Dữ liệu có cấu trúc (schema.org, JSON-LD) cho từng trang công khai. */
import type { PageMeta } from './pages';
import { absoluteUrl, SITE_URL, SOCIAL_PROFILES } from './site';

type JsonLd = Readonly<Record<string, unknown>>;

const ORG_ID = `${SITE_URL}/#organization`;
const CC_BY = 'https://creativecommons.org/licenses/by/4.0/';

function organization(name: string): JsonLd {
  return {
    '@type': 'Organization',
    '@id': ORG_ID,
    name,
    url: absoluteUrl('/'),
    logo: `${SITE_URL}/icons/icon-512.png`,
    sameAs: SOCIAL_PROFILES,
  };
}

/** Mỗi trang được đọc riêng: khai báo nhà xuất bản ngay tại chỗ, không chỉ trỏ @id tới khối ở trang chủ. */
function publisher(name: string): JsonLd {
  return { '@type': 'Organization', '@id': ORG_ID, name, url: absoluteUrl('/') };
}

function webApplication(page: PageMeta, lang: string): JsonLd {
  return {
    '@type': 'WebApplication',
    name: page.name,
    url: absoluteUrl(page.path),
    description: page.description,
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript',
    inLanguage: lang,
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'VND' },
    publisher: { '@id': ORG_ID },
  };
}

function breadcrumbList(page: PageMeta): JsonLd {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: page.breadcrumbs.map((crumb, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

function learningResource(page: PageMeta, siteName: string, lang: string): JsonLd | null {
  const info = page.learning;
  if (!info) return null;
  return {
    '@type': 'LearningResource',
    name: page.name,
    description: page.description,
    url: absoluteUrl(page.path),
    inLanguage: lang,
    learningResourceType: info.resourceType,
    isAccessibleForFree: true,
    publisher: publisher(siteName),
    ...(info.minutes ? { timeRequired: `PT${info.minutes}M` } : {}),
    ...(info.ccBy ? { license: CC_BY } : {}),
  };
}

function entriesLd(page: PageMeta): JsonLd | null {
  const entries = page.entries;
  if (!entries) return null;
  const url = absoluteUrl(page.path);
  if (entries.kind === 'faq') {
    return {
      '@type': 'FAQPage',
      url,
      mainEntity: entries.items.map((item) => ({ '@type': 'Question', name: item.name, acceptedAnswer: { '@type': 'Answer', text: item.text } })),
    };
  }
  return {
    '@type': 'DefinedTermSet',
    name: page.name,
    url,
    hasDefinedTerm: entries.items.map((item) => ({ '@type': 'DefinedTerm', name: item.name, description: item.text, url: `${url}#${item.anchor}` })),
  };
}

/** Một khối @graph cho trang: trang chủ có tổ chức + ứng dụng; trang khác có breadcrumb (+ tài nguyên học tập). */
export function jsonLdFor(page: PageMeta, siteName: string, lang: string): JsonLd {
  const graph = page.isHome
    ? [organization(siteName), webApplication(page, lang)]
    : [breadcrumbList(page), learningResource(page, siteName, lang), entriesLd(page)].filter((item): item is JsonLd => item !== null);
  return { '@context': 'https://schema.org', '@graph': graph };
}
