/** Danh sách thuật toán của trang Thuật toán (id dùng trong mã và khóa dịch, không phải đường dẫn). */
export const PLAYGROUND_ALGOS = ['knn', 'decision-tree', 'linear-regression', 'gradient-descent', 'k-means', 'neural-network'] as const;

export type PlaygroundAlgo = (typeof PLAYGROUND_ALGOS)[number];

/**
 * Đường dẫn /thu-nghiem/:slug — tiếng Việt không dấu cho dễ tìm; giữ "knn", "gradient-descent", "k-means"
 * vì người học tìm kiếm bằng đúng các từ này.
 */
export const ALGO_SLUGS: Readonly<Record<PlaygroundAlgo, string>> = {
  knn: 'knn',
  'decision-tree': 'cay-quyet-dinh',
  'linear-regression': 'hoi-quy-tuyen-tinh',
  'gradient-descent': 'gradient-descent',
  'k-means': 'phan-cum-k-means',
  'neural-network': 'mang-no-ron',
};

export function isPlaygroundAlgo(value: string | undefined): value is PlaygroundAlgo {
  return value !== undefined && (PLAYGROUND_ALGOS as readonly string[]).includes(value);
}

/** Thuật toán ứng với slug trên đường dẫn; slug lạ → undefined. */
export function algoFromSlug(slug: string | undefined): PlaygroundAlgo | undefined {
  return PLAYGROUND_ALGOS.find((algo) => ALGO_SLUGS[algo] === slug);
}
