import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import vi from '@/i18n/vi.json';
import { createTestRepository, renderApp } from '../../../tests/setup/render';
import { publicPages } from './pages';
import { createTranslator } from './translate';

const pages = publicPages(createTranslator(vi));

beforeEach(async () => {
  await i18n.changeLanguage('vi');
  document.head.innerHTML = '<meta name="description" content="chung" />';
});

describe('trang công khai trong ứng dụng', () => {
  test.each(pages.map((p) => [p.path, p.title] as const))('%s mở được trang thật và đặt tiêu đề tab', async (path, title) => {
    renderApp(path, createTestRepository().repository);
    expect(screen.queryByRole('heading', { level: 1, name: 'Không tìm thấy trang' })).toBeNull();
    await waitFor(() => expect(document.title).toBe(title));
  });

  test('chuyển trang trong ứng dụng thì tiêu đề và mô tả đổi theo', async () => {
    renderApp('/', createTestRepository().repository);
    await waitFor(() => expect(document.title).toBe('LUP Machine – Tự dạy máy học ngay trên trình duyệt'));
    await userEvent.click(screen.getByRole('navigation', { name: 'Điều hướng chính' }).querySelector('a[href="/bai-hoc"]')!);
    await waitFor(() => expect(document.title).toBe('Bài học AI cho học sinh: giáo án và phiếu bài tập – LUP Machine'));
    expect(document.querySelector('meta[name="description"]')!.getAttribute('content')).toBe(pages.find((p) => p.path === '/bai-hoc')!.description);
  });

  test('trang công khai: canonical đúng địa chỉ có / cuối', async () => {
    renderApp('/bai-hoc', createTestRepository().repository);
    await waitFor(() => expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://vantupham.github.io/lupmachine/bai-hoc/'));
  });

  test('trang không công khai: tên ứng dụng, mô tả chung, gỡ canonical của trang trước', async () => {
    document.head.insertAdjacentHTML('beforeend', '<link rel="canonical" href="https://vantupham.github.io/lupmachine/bai-hoc/" />');
    document.querySelector('meta[name="description"]')!.setAttribute('content', 'mô tả của bài học');
    renderApp('/khong-co', createTestRepository().repository);
    await waitFor(() => expect(document.title).toBe('LUP Machine'));
    expect(document.querySelector('meta[name="description"]')!.getAttribute('content')).toBe(vi.seo.home.summary);
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
  });

  test('đổi sang tiếng Anh thì tiêu đề tab theo tiếng Anh', async () => {
    renderApp('/thu-nghiem', createTestRepository().repository);
    await i18n.changeLanguage('en');
    await waitFor(() => expect(document.title).toBe('Visual machine learning algorithms: k-NN, decision trees, k-means – LUP Machine'));
    await i18n.changeLanguage('vi');
  });
});
