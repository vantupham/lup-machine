import { isPlaygroundAlgo } from '../features/playground/catalog';
import { algoPath, PATHS } from './paths';

/** Đường dẫn cũ (thời dùng #/…) đã đổi tên; phần còn lại phía sau giữ nguyên. */
const RENAMED: ReadonlyArray<readonly [string, string]> = [
  ['/lessons', PATHS.lessons],
  ['/about', PATHS.about],
];

const OLD_PLAYGROUND = /^\/playground(?:\/([^/]*))?\/?$/i;

/**
 * Link cũ dạng `…/lupmachine/#/lessons/x` (đã gửi qua Zalo, in trong video, mã QR) → đường dẫn mới `/bai-hoc/x`.
 * Trả về null khi không phải link cũ (không có `#/`, hoặc là neo trong trang như `#main`).
 * `search`: phần `?…` đứng trước dấu #, giữ lại khi phía sau # không có tham số riêng.
 */
export function legacyHashToPath(hash: string, search = ''): string | null {
  if (!hash.startsWith('#/')) return null;
  // Gộp nhiều dấu / ở đầu: "//x" sẽ bị trình duyệt hiểu là một địa chỉ trang khác.
  const route = hash.slice(1).replace(/^\/+/, '/');
  const queryStart = route.indexOf('?');
  const pathname = queryStart === -1 ? route : route.slice(0, queryStart);
  const query = queryStart === -1 ? search : route.slice(queryStart);
  // HashRouter so tên trang không phân biệt hoa thường; slug thuật toán so bằng chữ thường.
  const lower = pathname.toLowerCase();

  const playground = OLD_PLAYGROUND.exec(pathname);
  if (playground) {
    const algo = playground[1]?.toLowerCase();
    if (!algo) return PATHS.playground + query;
    return (isPlaygroundAlgo(algo) ? algoPath(algo) : `${PATHS.playground}/${playground[1]}`) + query;
  }

  const renamed = RENAMED.find(([old]) => lower === old || lower.startsWith(`${old}/`));
  if (renamed) return renamed[1] + pathname.slice(renamed[0].length) + query;
  return pathname + query;
}
