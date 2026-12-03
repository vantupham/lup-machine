import { act, render, screen } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { FormulaDetails } from './FormulaDetails';
import { useModeStore } from './mode-store';

function Counter() {
  const [n, setN] = useState(0);
  return <button type="button" onClick={() => setN(n + 1)}>Đã bấm {n}</button>;
}

function Heavy() {
  return <p>logit = W·x + b</p>;
}

describe('phần phép tính chi tiết', () => {
  afterEach(() => useModeStore.setState({ mode: 'explore' }));

  test('Khám phá: thu gọn, chưa dựng nội dung; mở ra mới thấy phép tính', async () => {
    useModeStore.setState({ mode: 'explore' });
    render(
      <FormulaDetails summary="Xem phép tính: một bước học">
        <Heavy />
      </FormulaDetails>,
    );
    expect(screen.getByText('Xem phép tính: một bước học')).toBeInTheDocument();
    expect(screen.queryByText('logit = W·x + b')).toBeNull();

    await userEvent.click(screen.getByText('Xem phép tính: một bước học'));
    expect(screen.getByText('logit = W·x + b')).toBeVisible();
  });

  test('Chuyên sâu: hiện thẳng, không có nút thu gọn', () => {
    useModeStore.setState({ mode: 'expert' });
    render(
      <FormulaDetails summary="Xem phép tính: một bước học">
        <Heavy />
      </FormulaDetails>,
    );
    expect(screen.getByText('logit = W·x + b')).toBeVisible();
    expect(screen.queryByTestId('formula-details')).toBeNull();
  });

  test('đổi chế độ không dựng lại nội dung đang mở (giữ lựa chọn bên trong)', async () => {
    useModeStore.setState({ mode: 'explore' });
    render(
      <FormulaDetails summary="Xem phép tính">
        <Counter />
      </FormulaDetails>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Xem phép tính' }));
    await userEvent.click(screen.getByRole('button', { name: 'Đã bấm 0' }));
    act(() => useModeStore.setState({ mode: 'expert' }));
    expect(screen.getByRole('button', { name: 'Đã bấm 1' })).toBeInTheDocument();
  });
});
