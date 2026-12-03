import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import enDict from '@/i18n/en.json';
import viDict from '@/i18n/vi.json';
import { TermText } from './TermText';

describe('giải thích thuật ngữ trong đoạn chữ', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('vi');
  });

  test('thuật ngữ thành nút; bấm hiện định nghĩa và ví dụ, bấm lại thì đóng', async () => {
    render(<p>{<TermText text="Sau mỗi lượt học, loss giảm dần." />}</p>);
    const button = screen.getByRole('button', { name: 'Giải thích "lượt học"' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('button', { name: 'Giải thích "loss"' })).toBeInTheDocument();

    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Lượt học (epoch)')).toBeInTheDocument();
    expect(screen.getByText(/xem hết các ví dụ Huấn luyện/)).toBeInTheDocument();
    expect(screen.getByText(/Ví dụ: Như làm hết một quyển bài tập/)).toBeInTheDocument();

    await userEvent.click(button);
    expect(screen.queryByText('Lượt học (epoch)')).toBeNull();
  });

  test('Esc hoặc bấm ra ngoài thì đóng', async () => {
    render(
      <div>
        <TermText text="Một vector" />
        <span>chỗ khác</span>
      </div>,
    );
    await userEvent.click(screen.getByRole('button', { name: /vector/ }));
    expect(screen.getByText(/dãy con số mô tả một mẫu/)).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByText(/dãy con số mô tả một mẫu/)).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: /vector/ }));
    await userEvent.click(screen.getByText('chỗ khác'));
    expect(screen.queryByText(/dãy con số mô tả một mẫu/)).toBeNull();
  });

  test('đoạn không có thuật ngữ giữ nguyên chữ', () => {
    render(<p data-testid="p"><TermText text="Thu ảnh cho từng lớp." /></p>);
    expect(screen.getByTestId('p')).toHaveTextContent('Thu ảnh cho từng lớp.');
    expect(screen.queryByRole('button')).toBeNull();
  });

  test.each([
    ['vi', viDict],
    ['en', enDict],
  ] as const)('bảng thuật ngữ %s: mỗi mục đủ cách viết, tên, định nghĩa, ví dụ; hai bản cùng danh sách', (_lang, dict) => {
    const terms = dict.glossary.terms as Record<string, Record<string, string>>;
    expect(Object.keys(terms).sort()).toEqual(Object.keys(viDict.glossary.terms).sort());
    for (const [id, entry] of Object.entries(terms)) {
      for (const field of ['match', 'name', 'def', 'example']) expect(entry[field], `${id}.${field}`).toBeTruthy();
    }
  });
});
