import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@/i18n';
import { LectureOptions, type LectureOptionsProps } from './LectureOptions';

function props(over: Partial<LectureOptionsProps> = {}): LectureOptionsProps {
  return {
    format: 'full', onFormat: vi.fn(),
    aspect: '16:9', onAspect: vi.fn(),
    resolution: '720p', onResolution: vi.fn(),
    level: 'explore', onLevel: vi.fn(),
    voiceMode: 'recorded', onVoiceMode: vi.fn(),
    canMachine: true,
    dialogue: true, onDialogue: vi.fn(),
    machineStyle: 'adult', onMachineStyle: vi.fn(),
    machineVoice: 'ngoc-lan', onMachineVoice: vi.fn(),
    burnSubtitles: true, onBurnSubtitles: vi.fn(),
    withMusic: false, onMusic: vi.fn(),
    includeStudentWriting: false, onStudentWriting: vi.fn(),
    ...over,
  };
}

describe('LectureOptions', () => {
  test('bài giảng: đủ các nhóm, nút đang chọn được đánh dấu', () => {
    render(<LectureOptions {...props()} />);
    for (const group of ['Định dạng', 'Khổ hình', 'Chất lượng', 'Mức', 'Giọng đọc', 'Thêm']) {
      expect(screen.getByRole('group', { name: group })).toBeInTheDocument();
    }
    expect(screen.getByRole('radio', { name: 'Bài giảng' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Ngang 16:9' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Giọng em' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Phụ đề' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Nhạc nền' })).not.toBeChecked();
    expect(screen.queryByRole('checkbox', { name: 'Hỏi–đáp' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Giọng máy chạy trên máy này/)).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Người đọc' })).not.toBeInTheDocument();
  });

  test('bấm vào nút (nhãn) thì báo lựa chọn mới', async () => {
    const user = userEvent.setup();
    const p = props();
    render(<LectureOptions {...p} />);
    await user.click(screen.getByText('Bản ngắn'));
    await user.click(screen.getByText('Dọc 9:16'));
    await user.click(screen.getByText('Giọng máy'));
    await user.click(screen.getByText('Nhạc nền'));
    expect(p.onFormat).toHaveBeenCalledWith('short');
    expect(p.onAspect).toHaveBeenCalledWith('9:16');
    expect(p.onVoiceMode).toHaveBeenCalledWith('machine');
    expect(p.onMusic).toHaveBeenCalledWith(true);
  });

  test('bản ngắn: ẩn khổ, mức, chữ học sinh', () => {
    render(<LectureOptions {...props({ format: 'short', aspect: '9:16' })} />);
    expect(screen.queryByRole('group', { name: 'Khổ hình' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Mức' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Chữ học sinh' })).not.toBeInTheDocument();
    expect(screen.getByText(/^Bản ngắn: khổ dọc, Full HD/)).toBeInTheDocument();
  });

  test('giọng máy, hỏi–đáp bật: không hiện kiểu giọng, ghi chú có giọng trẻ em', () => {
    render(<LectureOptions {...props({ voiceMode: 'machine' })} />);
    expect(screen.getByRole('checkbox', { name: 'Hỏi–đáp' })).toBeChecked();
    expect(screen.queryByRole('group', { name: 'Kiểu giọng' })).not.toBeInTheDocument();
    expect(screen.getByText(/Giọng máy chạy trên máy này.*Giọng kiểu trẻ em/)).toBeInTheDocument();
  });

  test('giọng máy, tắt hỏi–đáp: chọn kiểu giọng người lớn / trẻ em', async () => {
    const user = userEvent.setup();
    const p = props({ voiceMode: 'machine', dialogue: false });
    render(<LectureOptions {...p} />);
    expect(screen.getByRole('radio', { name: 'Người lớn' })).toBeChecked();
    expect(screen.queryByText(/Giọng kiểu trẻ em/)).not.toBeInTheDocument();
    await user.click(screen.getByText('Trẻ em'));
    expect(p.onMachineStyle).toHaveBeenCalledWith('child');
  });

  test('bản ngắn với giọng máy: không có hỏi–đáp, vẫn chọn kiểu giọng', () => {
    render(<LectureOptions {...props({ format: 'short', voiceMode: 'machine' })} />);
    expect(screen.queryByRole('checkbox', { name: 'Hỏi–đáp' })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Kiểu giọng' })).toBeInTheDocument();
  });

  test('giọng máy: chọn 1 trong 5 người đọc, kể cả khi hỏi–đáp và ở bản ngắn', async () => {
    const user = userEvent.setup();
    const p = props({ voiceMode: 'machine' });
    const { rerender } = render(<LectureOptions {...p} />);
    const group = screen.getByRole('group', { name: 'Người đọc' });
    expect(Array.from(group.querySelectorAll('input[type=radio]'), (r) => r.getAttribute('value'))).toEqual(['ngoc-lan', 'minh-anh', 'quang-huy', 'thu-ha', 'yen-nhi']);
    expect(screen.getByRole('radio', { name: 'Ngọc Lan' })).toBeChecked();
    expect(screen.getByText('Quang Huy').closest('label')).toHaveAttribute('title', 'Giọng nam miền Bắc');
    await user.click(screen.getByText('Quang Huy'));
    expect(p.onMachineVoice).toHaveBeenCalledWith('quang-huy');
    rerender(<LectureOptions {...p} format="short" />);
    expect(screen.getByRole('group', { name: 'Người đọc' })).toBeInTheDocument();
  });

  test('không dùng được giọng máy: ẩn nút, báo chỉ đọc tiếng Việt', () => {
    render(<LectureOptions {...props({ canMachine: false })} />);
    expect(screen.queryByRole('radio', { name: 'Giọng máy' })).not.toBeInTheDocument();
    expect(screen.getByText(/chỉ đọc được tiếng Việt/)).toBeInTheDocument();
  });
});
