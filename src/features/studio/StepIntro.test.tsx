import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactNode } from 'react';
import i18n from '@/i18n';
import enDict from '@/i18n/en.json';
import viDict from '@/i18n/vi.json';
import { PROJECT_TYPES } from '@/storage/schemas/manifest';
import { RepositoriesProvider, type Repositories } from '@/storage/repository-context';
import { useModeStore } from '@/ui/mode-store';
import { createTestRepository } from '../../../tests/setup/render';
import { NotebookProvider } from '@/features/notebook/NotebookContext';
import type { ProjectType } from '@/storage/schemas/project';
import { STEP_KEYS, StepBar, studioStepTargets } from './StepBar';
import { StepIntro } from './StepIntro';
import { StudioStep } from './StudioStep';

function withProject(projectType: ProjectType, children: ReactNode) {
  const r = createTestRepository();
  const repositories: Repositories = { ...r, projects: r.repository };
  return (
    <RepositoriesProvider repositories={repositories}>
      <NotebookProvider projectId="p1" projectType={projectType}>
        {children}
      </NotebookProvider>
    </RepositoriesProvider>
  );
}

describe('thẻ mở đầu mỗi bước', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('vi');
    useModeStore.setState({ mode: 'explore' });
  });

  test('Khám phá: có "Để làm gì", hình ảnh so sánh và "Xong khi" của đúng loại dự án', () => {
    render(withProject('audio', <StepIntro step="data" />));
    const card = screen.getByTestId('step-intro-data');
    expect(within(card).getByText(/Thu âm thanh cho từng nhóm/)).toBeInTheDocument();
    expect(within(card).getByText(/Vở bài tập và đề thi/)).toBeInTheDocument();
    expect(within(card).getByText(/Có ít nhất 2 nhóm, cả thảy từ 6 đoạn/)).toBeInTheDocument();
  });

  test('Chuyên sâu: bỏ hình ảnh so sánh, giữ mục đích và tiêu chí xong', () => {
    useModeStore.setState({ mode: 'expert' });
    render(withProject('image', <StepIntro step="train" />));
    const card = screen.getByTestId('step-intro-train');
    expect(within(card).queryByText('Giống như:')).toBeNull();
    expect(within(card).getByText('Để làm gì:')).toBeInTheDocument();
    expect(within(card).getByText('Xong khi:')).toBeInTheDocument();
  });

  test('ngoài trang dự án (không có sổ tay) thì không hiện', () => {
    render(<StepIntro step="data" />);
    expect(screen.queryByTestId('step-intro-data')).toBeNull();
  });

  test.each([
    ['vi', viDict],
    ['en', enDict],
  ] as const)('bản %s có đủ nội dung cho mọi loại dự án và cả 6 bước', (_lang, dict) => {
    const intro = dict.stepIntro as unknown as Record<string, Record<string, Record<string, string> | string>>;
    for (const step of STEP_KEYS) expect(intro.analogy?.[step]).toBeTruthy();
    for (const type of PROJECT_TYPES) {
      for (const step of STEP_KEYS) {
        const entry = intro[type]?.[step] as Record<string, string> | undefined;
        expect(entry?.purpose, `${type}.${step}.purpose`).toBeTruthy();
        expect(entry?.done, `${type}.${step}.done`).toBeTruthy();
      }
    }
  });
});

describe('bấm bước chưa mở trên thanh các bước', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('vi');
    window.scrollTo = vi.fn();
  });

  test('hiện lời nhắc cụ thể còn thiếu gì', async () => {
    render(
      withProject(
        'tabular',
        <main id="main">
          <StepBar targets={studioStepTargets('demo')} />
          <StudioStep n={1} id="demo-step-data" title="Dữ liệu">…</StudioStep>
          <StudioStep n={2} id="demo-step-check" title="Kiểm tra">…</StudioStep>
        </main>,
      ),
    );
    const bar = screen.getByRole('navigation', { name: 'Các bước của dự án' });
    await userEvent.click(within(bar).getByRole('button', { name: /^Bước 5:/ }));
    expect(within(bar).getByRole('status')).toHaveTextContent('Bước 5 chưa mở: cần bấm Huấn luyện ở bước 4.');
  });

  test('trang đổi (một bước vừa mở) thì lời nhắc cũ tự biến mất', async () => {
    function Page() {
      const [hasCheck, setHasCheck] = useState(false);
      return (
        <main id="main">
          <StepBar targets={studioStepTargets('demo')} />
          <StudioStep n={1} id="demo-step-data" title="Dữ liệu">
            <button type="button" onClick={() => setHasCheck(true)}>Thêm bảng</button>
          </StudioStep>
          {hasCheck && <StudioStep n={2} id="demo-step-check" title="Kiểm tra">…</StudioStep>}
        </main>
      );
    }
    render(withProject('tabular', <Page />));
    const bar = screen.getByRole('navigation', { name: 'Các bước của dự án' });
    await userEvent.click(within(bar).getByRole('button', { name: /^Bước 3:/ }));
    expect(within(bar).getByRole('status')).toHaveTextContent('Bước 3 chưa mở');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm bảng' }));
    await waitFor(() => expect(within(bar).getByRole('status')).toBeEmptyDOMElement());
  });

  test('không có sổ tay thì dùng câu nhắc chung', async () => {
    render(
      <main id="main">
        <StepBar targets={studioStepTargets('demo')} />
        <StudioStep n={1} id="demo-step-data" title="Dữ liệu">…</StudioStep>
      </main>,
    );
    const bar = screen.getByRole('navigation', { name: 'Các bước của dự án' });
    await userEvent.click(within(bar).getByRole('button', { name: /^Bước 3:/ }));
    expect(within(bar).getByRole('status')).toHaveTextContent('Làm xong các bước trước để mở bước này');
  });
});
