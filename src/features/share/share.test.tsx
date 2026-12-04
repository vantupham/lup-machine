import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import { createTestRepository, renderApp } from '../../../tests/setup/render';
import { canMakeResultCard, resultCardText, type ResultCardData } from './result-card';
import { facebookShareUrl, isShareAbort, xShareUrl } from '@/app/share/share-links';

const download = vi.hoisted(() => ({ downloadBlob: vi.fn(), downloadText: vi.fn() }));
vi.mock('@/ui/download', () => download);
const renderer = vi.hoisted(() => ({ renderResultCard: vi.fn(async () => new Blob(['png'], { type: 'image/png' })) }));
vi.mock('./result-card.browser', () => renderer);

const { ResultCardActions } = await import('./ResultCardActions');

const vi18n = () => i18n.getFixedT('vi');
const base: ResultCardData = { classNames: ['Lá khỏe', 'Gỉ sắt', 'Đốm góc'], metric: 'accuracy', testScore: 0.7222, trainCount: 72, testCount: 18 };

function stubNavigator(props: Record<string, unknown>) {
  const originals = Object.fromEntries(Object.keys(props).map((k) => [k, Object.getOwnPropertyDescriptor(navigator, k)]));
  for (const [k, v] of Object.entries(props)) Object.defineProperty(navigator, k, { value: v, configurable: true, writable: true });
  return () => {
    for (const [k, d] of Object.entries(originals)) {
      if (d) Object.defineProperty(navigator, k, d);
      else delete (navigator as unknown as Record<string, unknown>)[k];
    }
  };
}

beforeEach(async () => {
  await i18n.changeLanguage('vi');
  download.downloadBlob.mockClear();
  renderer.renderResultCard.mockClear();
});

describe('chữ trên thẻ kết quả', () => {
  test('phân loại: tên các lớp, điểm làm tròn xuống, số mẫu; không có tên dự án', () => {
    expect(resultCardText(vi18n(), 'vi', base)).toEqual({
      kicker: 'Kết quả thí nghiệm học máy',
      headline: 'Mình đã dạy máy phân biệt Lá khỏe, Gỉ sắt và Đốm góc',
      score: '72%',
      scoreLabel: 'đoán đúng trên dữ liệu máy chưa từng thấy',
      counts: '72 mẫu Huấn luyện · 18 mẫu Kiểm tra',
      tryIt: 'Tự thử tại LUP Machine',
    });
  });

  test('không bao giờ hiện 100% khi chưa đúng hết', () => {
    expect(resultCardText(vi18n(), 'vi', { ...base, testScore: 0.996 }).score).toBe('99%');
    expect(resultCardText(vi18n(), 'vi', { ...base, testScore: 1 }).score).toBe('100%');
  });

  test('nhiều lớp: chỉ ghi 3 lớp đầu và "N lớp khác"', () => {
    const many = { ...base, classNames: ['A', 'B', 'C', 'D', 'E', 'F'] };
    expect(resultCardText(vi18n(), 'vi', many).headline).toBe('Mình đã dạy máy phân biệt A, B, C và 3 lớp khác');
  });

  test('dự đoán số: R² hai chữ số thập phân theo ngôn ngữ', () => {
    const r2 = resultCardText(vi18n(), 'vi', { ...base, metric: 'r2', testScore: 0.8137 });
    expect(r2.headline).toBe('Mình đã dạy máy dự đoán một con số');
    expect(r2.score).toBe('0,81');
    expect(resultCardText(i18n.getFixedT('en'), 'en', { ...base, metric: 'r2', testScore: 0.8137 }).score).toBe('0.81');
  });

  test('chỉ tạo thẻ khi có điểm trên tập Kiểm tra', () => {
    expect(canMakeResultCard({ testScore: 0.5, testCount: 10 })).toBe(true);
    expect(canMakeResultCard({ testScore: null, testCount: 10 })).toBe(false);
    expect(canMakeResultCard({ testScore: 0.5, testCount: 0 })).toBe(false);
    expect(canMakeResultCard({ testScore: Number.NaN, testCount: 4 })).toBe(false);
  });
});

describe('khoe kết quả', () => {
  test('máy tính: tải thẻ PNG, có lời nhắc quyền riêng tư', async () => {
    render(<ResultCardActions data={base} />);
    expect(screen.getByText(/Kiểm tra tên lớp không có họ tên thật/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Chia sẻ thẻ/ })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /Tải thẻ kết quả/ }));
    expect(renderer.renderResultCard).toHaveBeenCalledWith(expect.objectContaining({ score: '72%' }));
    expect(download.downloadBlob).toHaveBeenCalledWith('lupmachine-ket-qua.png', expect.any(File));
  });

  test('điện thoại: chia sẻ thẳng tệp ảnh qua bảng chia sẻ của máy; đóng bảng chia sẻ không báo lỗi', async () => {
    const share = vi.fn().mockRejectedValueOnce(new DOMException('cancel', 'AbortError')).mockResolvedValue(undefined);
    const restore = stubNavigator({ share, canShare: () => true });
    try {
      render(<ResultCardActions data={base} />);
      const button = screen.getByRole('button', { name: /Chia sẻ thẻ kết quả/ });
      await userEvent.click(button);
      expect(screen.queryByRole('alert')).toBeNull();
      await userEvent.click(button);
      expect(share).toHaveBeenLastCalledWith({ files: [expect.any(File)], title: 'Khoe kết quả' });
      expect(download.downloadBlob).not.toHaveBeenCalled();
    } finally {
      restore();
    }
  });

  test('lỗi khi vẽ thẻ thì báo rõ', async () => {
    renderer.renderResultCard.mockRejectedValueOnce(new Error('canvas hỏng'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<ResultCardActions data={base} />);
    await userEvent.click(screen.getByRole('button', { name: /Tải thẻ kết quả/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Không tạo được thẻ: canvas hỏng');
  });
});

describe('nút Chia sẻ trang', () => {
  test('liên kết chia sẻ mã hóa đúng địa chỉ', () => {
    expect(facebookShareUrl('https://a.b/x/?q=1')).toBe('https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fa.b%2Fx%2F%3Fq%3D1');
    expect(xShareUrl('https://a.b/', 'Bài học: AI?')).toBe('https://x.com/intent/post?url=https%3A%2F%2Fa.b%2F&text=B%C3%A0i%20h%E1%BB%8Dc%3A%20AI%3F');
    expect(isShareAbort(new DOMException('x', 'AbortError'))).toBe(true);
    expect(isShareAbort(new Error('x'))).toBe(false);
  });

  test('máy tính: menu Sao chép link / Facebook / X với địa chỉ trang tạo sẵn', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const restore = stubNavigator({ share: undefined, clipboard: { writeText } });
    try {
      renderApp('/bai-hoc/ai-hoc-nham', createTestRepository().repository);
      await userEvent.click(screen.getByRole('button', { name: 'Chia sẻ' }));
      const menu = screen.getByRole('group', { name: 'Chia sẻ trang này' });
      const url = 'https://vantupham.github.io/lupmachine/bai-hoc/ai-hoc-nham/';
      expect(within(menu).getByRole('link', { name: 'Facebook' })).toHaveAttribute('href', facebookShareUrl(url));
      await userEvent.click(within(menu).getByRole('button', { name: 'Sao chép link' }));
      expect(writeText).toHaveBeenCalledWith(url);
      expect(screen.getByText('Đã sao chép link')).toBeInTheDocument();
    } finally {
      restore();
    }
  });

  test('điện thoại: mở bảng chia sẻ của máy với tiêu đề và địa chỉ trang', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const restore = stubNavigator({ share });
    try {
      renderApp('/thu-nghiem/knn', createTestRepository().repository);
      await userEvent.click(screen.getByRole('button', { name: 'Chia sẻ' }));
      expect(share).toHaveBeenCalledWith({
        title: 'k láng giềng gần nhất (k-NN): minh họa trực quan từng bước – LUP Machine',
        url: 'https://vantupham.github.io/lupmachine/thu-nghiem/knn/',
      });
      expect(screen.queryByRole('group', { name: 'Chia sẻ trang này' })).toBeNull();
    } finally {
      restore();
    }
  });

  test('chân trang có các kênh @lupmachine', () => {
    renderApp('/', createTestRepository().repository);
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByText('Theo dõi @lupmachine:')).toBeInTheDocument();
    for (const name of ['Facebook', 'TikTok', 'YouTube', 'Instagram', 'Threads', 'X']) {
      expect(within(footer).getByRole('link', { name })).toHaveAttribute('href', expect.stringContaining('lupmachine'));
    }
  });
});
