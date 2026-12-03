/**
 * Danh sách trang công khai cho máy tìm kiếm: tiêu đề, mô tả, đường dẫn breadcrumb, liên kết con.
 * Dùng chung cho bản build (sinh HTML tĩnh từng trang, sitemap) và ứng dụng (đổi tiêu đề tab khi chuyển trang).
 * Không phụ thuộc trình duyệt hay i18next: nhận hàm dịch `t` từ bên ngoài.
 */
import { LESSONS } from '../../content/lessons';
import { PLAYGROUND_ALGOS } from '../../features/playground/catalog';
import { GLOSSARY_GROUPS, TERM_ANCHORS } from '../../features/glossary/glossary-catalog';
import { FAQ_ITEMS } from '../../features/faq/faq-catalog';
import { algoPath, lessonPath, PATHS, worksheetPath } from '../paths';

/** Google cắt mô tả dài ~160 ký tự; quá 200 thì bỏ phần phụ (thời lượng) để ý chính không bị cắt. */
export const MAX_DESCRIPTION = 200;

export type Translate = (key: string, values?: Readonly<Record<string, string | number>>) => string;

export interface PageLink {
  readonly name: string;
  readonly path: string;
}

/** Loại tài nguyên học tập (schema.org LearningResource). */
export interface LearningInfo {
  readonly resourceType: 'lesson plan' | 'worksheet' | 'interactive simulation';
  readonly minutes?: number;
  /** Nội dung bài học theo CC BY 4.0 (CONTENT_LICENSE.md). */
  readonly ccBy?: boolean;
}

/** Đoạn văn chính của trang (đưa vào <noscript> cho máy tìm kiếm không chạy JavaScript). */
export interface PageArticle {
  readonly heading: string;
  readonly paragraphs: readonly string[];
}

/** Mục có neo riêng trên trang (thuật ngữ, câu hỏi): dùng cho JSON-LD và <noscript>. */
export interface PageEntry {
  readonly anchor: string;
  readonly name: string;
  readonly text: string;
}

/** Danh sách mục của trang Thuật ngữ (DefinedTermSet) hoặc Hỏi đáp (FAQPage). */
export interface PageEntries {
  readonly kind: 'glossary' | 'faq';
  readonly items: readonly PageEntry[];
}

export interface PageMeta {
  readonly path: string;
  /** Tiêu đề đầy đủ cho thẻ <title> (đã có "– LUP Machine"). */
  readonly title: string;
  /** Tên ngắn (breadcrumb). */
  readonly name: string;
  readonly description: string;
  readonly isHome: boolean;
  /** Từ trang chủ tới trang này (gồm cả trang này). */
  readonly breadcrumbs: readonly PageLink[];
  /** Liên kết tới trang con (bản không JavaScript). */
  readonly links: readonly PageLink[];
  readonly learning?: LearningInfo;
  readonly article?: PageArticle;
  readonly entries?: PageEntries;
}

interface PageInput {
  readonly path: string;
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly parents: readonly PageLink[];
  readonly links?: readonly PageLink[];
  readonly learning?: LearningInfo;
  readonly article?: PageArticle;
  readonly entries?: PageEntries;
}

function makePage(t: Translate, input: PageInput): PageMeta {
  const self = { name: input.name, path: input.path };
  return {
    path: input.path,
    name: input.name,
    title: t('seo.titleTemplate', { title: input.title }),
    description: input.description,
    isHome: false,
    breadcrumbs: [...input.parents, self],
    links: input.links ?? [],
    ...(input.learning ? { learning: input.learning } : {}),
    ...(input.article ? { article: input.article } : {}),
    ...(input.entries ? { entries: input.entries } : {}),
  };
}

function lessonPages(t: Translate, home: PageLink, hub: PageLink): PageMeta[] {
  return LESSONS.flatMap((lesson) => {
    const page = { name: lesson.title, path: lessonPath(lesson.id) };
    const worksheetName = t('seo.worksheet.title', { title: lesson.title });
    const withMinutes = t('seo.lesson.summary', { summary: lesson.summary, minutes: lesson.minutes });
    return [
      makePage(t, {
        ...page,
        title: lesson.title,
        description: withMinutes.length <= MAX_DESCRIPTION ? withMinutes : lesson.summary,
        parents: [home, hub],
        links: [{ name: worksheetName, path: worksheetPath(lesson.id) }],
        learning: { resourceType: 'lesson plan', minutes: lesson.minutes, ccBy: true },
      }),
      makePage(t, {
        name: worksheetName,
        path: worksheetPath(lesson.id),
        title: worksheetName,
        description: t('seo.worksheet.summary', { title: lesson.title }),
        parents: [home, hub, page],
        learning: { resourceType: 'worksheet', ccBy: true },
      }),
    ];
  });
}

function algoPages(t: Translate, home: PageLink, hub: PageLink): PageMeta[] {
  return PLAYGROUND_ALGOS.map((algo) => {
    const name = t(`playground.algos.${algo}.name`);
    const explainer = `playground.algos.${algo}.explainer`;
    return makePage(t, {
      name,
      path: algoPath(algo),
      title: t('seo.algo.title', { name }),
      description: t('seo.algo.summary', { intro: t(`playground.algos.${algo}.intro`) }),
      parents: [home, hub],
      learning: { resourceType: 'interactive simulation' },
      article: { heading: t(`${explainer}.title`), paragraphs: [t(`${explainer}.whatIs`), t(`${explainer}.analogy`)] },
    });
  });
}

function glossaryEntries(t: Translate): PageEntries {
  return {
    kind: 'glossary',
    items: GLOSSARY_GROUPS.flatMap((g) => g.terms).map((term) => ({
      anchor: TERM_ANCHORS[term] ?? term,
      name: t(`glossary.terms.${term}.name`),
      text: `${t(`glossary.terms.${term}.def`)} ${t('glossary.example')}: ${t(`glossary.terms.${term}.example`)}`,
    })),
  };
}

function faqEntries(t: Translate): PageEntries {
  return { kind: 'faq', items: FAQ_ITEMS.map(({ id, anchor }) => ({ anchor, name: t(`faq.items.${id}.q`), text: t(`faq.items.${id}.a`) })) };
}

/** Mọi trang công khai, trang chủ đứng đầu. */
export function publicPages(t: Translate): PageMeta[] {
  const home: PageLink = { name: t('seo.breadcrumbHome'), path: PATHS.home };
  const lessonsHub: PageLink = { name: t('lessons.title'), path: PATHS.lessons };
  const playgroundHub: PageLink = { name: t('playground.title'), path: PATHS.playground };
  const section = (path: string, key: string, name: string, links: readonly PageLink[] = [], entries?: PageEntries): PageMeta =>
    makePage(t, { path, name, title: t(`seo.${key}.title`), description: t(`seo.${key}.summary`), parents: [home], links, ...(entries ? { entries } : {}) });

  const lessons = lessonPages(t, home, lessonsHub);
  const algos = algoPages(t, home, playgroundHub);
  const sections = [
    section(PATHS.studio, 'studio', t('nav.studio')),
    section(PATHS.lessons, 'lessons', lessonsHub.name, lessons.filter((p) => p.learning?.resourceType === 'lesson plan')),
    section(PATHS.playground, 'playground', playgroundHub.name, algos),
    section(PATHS.ethics, 'ethics', t('nav.ethics')),
    section(PATHS.teacher, 'teacher', t('nav.teacher')),
    section(PATHS.about, 'about', t('nav.about')),
    section(PATHS.glossary, 'glossary', t('glossaryPage.title'), [], glossaryEntries(t)),
    section(PATHS.faq, 'faq', t('faq.title'), [], faqEntries(t)),
  ];
  const homePage: PageMeta = {
    path: PATHS.home,
    name: t('seo.siteName'),
    title: t('seo.home.title'),
    description: t('seo.home.summary'),
    isHome: true,
    breadcrumbs: [home],
    links: sections.map(({ name, path }) => ({ name, path })),
  };
  return [homePage, ...sections, ...lessons, ...algos];
}

/** Trang công khai ứng với đường dẫn (bỏ qua dấu / cuối); trang riêng (dự án, không tồn tại) → undefined. */
export function pageForPath(pathname: string, t: Translate): PageMeta | undefined {
  const path = pathname === '/' ? '/' : pathname.replace(/\/+$/, '') || '/';
  return publicPages(t).find((p) => p.path === path);
}
