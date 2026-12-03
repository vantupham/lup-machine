import { ALGO_SLUGS, type PlaygroundAlgo } from '../features/playground/catalog';

/**
 * Đường dẫn các trang (URL thật, tiếng Việt không dấu). Một nơi duy nhất cho liên kết, bảng định tuyến
 * và việc chuyển link cũ dạng #/… — đổi ở đây là đổi khắp nơi.
 */
export const PATHS = {
  home: '/',
  studio: '/studio',
  lessons: '/bai-hoc',
  playground: '/thu-nghiem',
  ethics: '/dao-duc',
  teacher: '/giao-vien',
  about: '/gioi-thieu',
  glossary: '/thuat-ngu',
  faq: '/hoi-dap',
} as const;

export const lessonPath = (lessonId: string): string => `${PATHS.lessons}/${lessonId}`;

export const worksheetPath = (lessonId: string): string => `${lessonPath(lessonId)}/phieu-bai-tap`;

export const algoPath = (algo: PlaygroundAlgo): string => `${PATHS.playground}/${ALGO_SLUGS[algo]}`;

/** Đường dẫn trong bảng định tuyến lồng nhau (bỏ dấu / đầu): '/bai-hoc' → 'bai-hoc'. */
export const routePath = (path: string): string => path.replace(/^\//, '');
