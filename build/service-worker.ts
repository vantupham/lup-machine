/**
 * Chạy ngoại tuyến (PWA) không cần thư viện ngoài: khi build, sinh `sw.js` chứa danh sách MỌI tệp của ứng dụng
 * (mã, giao diện, mô hình MobileNet). Lần đầu mở trang có mạng, trình duyệt tải sẵn tất cả;
 * từ lần sau phòng máy mất mạng vẫn chạy được.
 *
 * Cập nhật an toàn: không ép kích hoạt ngay (không skipWaiting) — phiên bản mới chỉ thay thế khi mọi tab cũ đã đóng,
 * tránh trường hợp trang cũ cần một tệp đã bị xóa khỏi cache.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';

export const SW_FILE = 'sw.js';
const CACHE_PREFIX = 'lup-machine-';
const VERSION_LENGTH = 12;
/** Không cần khi chạy: bản đồ nguồn (gỡ lỗi, rất nặng) và tài liệu. */
const SKIPPED_EXTENSIONS = ['.map', '.md'];
/** Ảnh xem trước chia sẻ (Open Graph) chỉ dành cho mạng xã hội: không lưu sẵn, không lưu khi dùng. */
const SOCIAL_ONLY_PREFIX = 'og/';
/** Bộ ảnh mẫu (vài MB) không lưu sẵn cho mọi người: chỉ lưu khi có người dùng tới lần đầu. */
const ON_DEMAND_PREFIX = 'datasets/';
/**
 * Tệp rất lớn chỉ một số người dùng tới (giọng máy ~26 MB, onnxruntime WASM ~15 MB): không lưu sẵn, lưu khi dùng
 * lần đầu vào một cache RIÊNG giữ qua các lần cập nhật — nếu nằm trong cache theo phiên bản thì mỗi lần
 * phát hành mới mọi người lại phải tải lại. Khi kích hoạt bản mới, tệp không còn dùng (đổi tên) bị dọn.
 */
const LARGE_CACHE = 'lup-large-files';
const LARGE_FILE = /^(?:tts\/|assets\/ort-wasm[^/]*\.wasm$)/;

export interface PublicFile {
  readonly path: string;
  readonly content: Buffer;
}

/** Mọi tệp trong thư mục public (đệ quy), đường dẫn dùng dấu / như trên web. */
export function listPublicFiles(dir: string): PublicFile[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const full = join(entry.parentPath, entry.name);
      return { path: relative(dir, full).split(sep).join('/'), content: readFileSync(full) };
    });
}

/** Danh sách tệp cần lưu sẵn: trang gốc + tệp build + tệp public, bỏ bản đồ nguồn (.map), tài liệu (.md), bộ ảnh mẫu và chính sw.js. */
export function precacheList(builtFiles: readonly string[], publicFiles: readonly string[]): string[] {
  const files = [...builtFiles, ...publicFiles].filter(
    (f) => !isSkipped(f) && !f.startsWith(ON_DEMAND_PREFIX) && !f.startsWith(SOCIAL_ONLY_PREFIX) && !LARGE_FILE.test(f) && f !== SW_FILE,
  );
  return ['./', ...[...new Set(files)].sort()];
}

const isSkipped = (file: string): boolean => SKIPPED_EXTENSIONS.some((ext) => file.endsWith(ext));

/** Tệp lớn lưu khi dùng (giọng máy, onnxruntime WASM) của bản build này: phần còn lại trong cache riêng bị dọn. */
export function largeFileList(builtFiles: readonly string[], publicFiles: readonly string[]): string[] {
  return [...new Set([...builtFiles, ...publicFiles].filter((f) => LARGE_FILE.test(f) && !isSkipped(f)))].sort();
}

/** Phiên bản cache băm theo tên + nội dung của mọi tệp: đổi bất kỳ tệp nào → phiên bản mới. */
export function cacheVersion(files: readonly PublicFile[]): string {
  const hash = createHash('sha256');
  [...files]
    .sort((a, b) => a.path.localeCompare(b.path))
    .forEach((f) => hash.update(`${f.path}\n`).update(f.content).update('\n'));
  return hash.digest('hex').slice(0, VERSION_LENGTH);
}

/**
 * `largeFiles`: mọi tệp lớn của bản build này. Khi kích hoạt, tệp lớn đã lưu KHÔNG có trong danh sách sẽ bị xóa,
 * nên danh sách rỗng (mặc định, chỉ dùng trong kiểm thử) sẽ dọn sạch cache tệp lớn. Plugin build luôn truyền đủ.
 */
export function renderServiceWorker(version: string, precache: readonly string[], largeFiles: readonly string[] = []): string {
  return `// Generated at build time by build/service-worker.ts - do not edit by hand.
const CACHE = ${JSON.stringify(CACHE_PREFIX + version)};
const PRECACHE = ${JSON.stringify(precache)};
const LARGE_CACHE = ${JSON.stringify(LARGE_CACHE)};
const LARGE_FILES = new Set(${JSON.stringify(largeFiles)}.map((f) => new URL(f, self.registration.scope).href));

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all([
          ...keys.filter((k) => k.startsWith(${JSON.stringify(CACHE_PREFIX)}) && k !== CACHE).map((k) => caches.delete(k)),
          keys.includes(LARGE_CACHE) ? pruneLargeFiles() : null,
        ]),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    // Trang: ưu tiên bản mới từ mạng; mất mạng thì dùng bản đã lưu.
    event.respondWith(fetch(request).catch(() => caches.match(new URL('index.html', self.registration.scope).href)));
    return;
  }
  // Mã, mô hình, ảnh: tên tệp có mã băm nên bản trong cache luôn đúng → dùng cache trước.
  // ignoreVary: thẻ <script crossorigin> gửi kèm Origin, còn bản lưu (tải lúc cài) có "Vary: Origin" → nếu không bỏ qua sẽ không khớp.
  event.respondWith(caches.match(request, { ignoreVary: true }).then((hit) => hit || fetchAndMaybeStore(event)));
});

// Tệp lớn của bản cũ (giọng máy hoặc onnxruntime đã đổi tên) không còn dùng: xóa để trả lại dung lượng.
function pruneLargeFiles() {
  return caches.open(LARGE_CACHE).then((cache) =>
    cache.keys().then((requests) => Promise.all(requests.filter((r) => !LARGE_FILES.has(r.url)).map((r) => cache.delete(r)))),
  );
}

// Bộ ảnh mẫu, giọng máy: lấy từ mạng lần đầu rồi lưu lại → lần sau mất mạng vẫn dùng được.
const ON_DEMAND = new URL(${JSON.stringify(ON_DEMAND_PREFIX)}, self.registration.scope).href;
function fetchAndMaybeStore(event) {
  const request = event.request;
  return fetch(request).then((response) => {
    const target = LARGE_FILES.has(request.url) ? LARGE_CACHE : request.url.startsWith(ON_DEMAND) ? CACHE : null;
    if (response.ok && target) {
      const copy = response.clone();
      // waitUntil: giữ service worker sống tới khi ghi xong vào cache.
      event.waitUntil(caches.open(target).then((cache) => cache.put(request, copy)));
    }
    return response;
  });
}
`;
}

export function serviceWorkerPlugin(publicDir: string): Plugin {
  return {
    name: 'lup-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const built = Object.values(bundle)
        .filter((item) => !item.fileName.endsWith('.map'))
        .map((item) => ({
          path: item.fileName,
          content: Buffer.from(item.type === 'asset' ? item.source : item.code),
        }));
      const publicFiles = listPublicFiles(publicDir);
      const builtPaths = [...built.map((f) => f.path), 'index.html'];
      const publicPaths = publicFiles.map((f) => f.path);
      const precache = precacheList(builtPaths, publicPaths);
      const version = cacheVersion([...built, ...publicFiles]);
      const source = renderServiceWorker(version, precache, largeFileList(builtPaths, publicPaths));
      this.emitFile({ type: 'asset', fileName: SW_FILE, source });
    },
  };
}
