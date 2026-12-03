import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '@/i18n';
import type { LectureScript } from '../lecture-script';
import type { LectureTimeline } from '../script-timeline';
import { coverTime } from './cover';
import { allCredits, buildPostText, licenseLink } from './post-text';

const download = vi.hoisted(() => ({ downloadText: vi.fn(), downloadBlob: vi.fn() }));
vi.mock('@/ui/download', () => download);

const { ShareTools } = await import('./ShareTools');

const photo = { author: 'Makerere AI Lab', source: 'github.com/AI-Lab-Makerere/ibean', license: 'MIT', licenseUrl: '' };
const voice = { author: 'VAIS-1000 (dữ liệu học của giọng máy)', source: 'ieee-dataport.org/x', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' };

const script: LectureScript = {
  language: 'vi',
  level: 'explore',
  format: 'short',
  images: [
    { id: 'a', credit: photo },
    { id: 'b', credit: photo },
    { id: 'c', credit: null },
  ],
  scenes: [
    { id: 'title', title: 'Mở đầu', step: null, lines: [], visual: { kind: 'title', projectName: 'Bác sĩ lá đậu', classNames: ['Lá khỏe', 'Gỉ sắt'] } },
    { id: 'credits', title: 'Ghi công', step: null, lines: [], visual: { kind: 'credits', credits: [photo, voice], hasVoice: true } },
  ],
};

const timeline = { scenes: [{ start: 0, end: 4 }, { start: 5, end: 9 }], cues: [], duration: 9 } as unknown as LectureTimeline;

describe('bài đăng gợi ý', () => {
  test('ghi công đầy đủ: ảnh và giọng máy, mỗi mục một lần', () => {
    expect(allCredits(script)).toEqual([photo, voice]);
  });

  test('tiêu đề hỏi, mô tả, link LUP Machine, hashtag, danh sách ghi công', () => {
    const text = buildPostText(i18n.getFixedT('vi'), 'vi', { projectName: 'Bác sĩ lá đậu', classNames: ['Lá khỏe', 'Gỉ sắt'], script });
    expect(text.split('\n')[0]).toBe('Bác sĩ lá đậu: máy tính có tự phân biệt được Lá khỏe và Gỉ sắt không?');
    expect(text).toContain('https://vantupham.github.io/lupmachine');
    expect(text).toContain('Theo dõi @lupmachine để xem thêm thí nghiệm AI.');
    expect(text).toContain('#LUPMachine #HocMay');
    expect(text).not.toContain('#AI ');
    expect(text).toContain('- Makerere AI Lab (MIT): github.com/AI-Lab-Makerere/ibean');
    expect(text).toContain('- VAIS-1000 (dữ liệu học của giọng máy) (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/): ieee-dataport.org/x');
  });

  test('ghi rõ thay đổi so với bản gốc (CC BY): ảnh cắt vuông, làm mờ mặt; giọng máy là mô hình đã chỉnh', () => {
    const text = buildPostText(i18n.getFixedT('vi'), 'vi', { projectName: 'P', classNames: ['A'], script });
    expect(text).toContain('làm mờ khuôn mặt');
  });

  test('ảnh CC BY không ghi link giấy phép: suy link từ tên giấy phép', () => {
    expect(licenseLink({ author: 'A', source: 's', license: 'CC BY 2.0', licenseUrl: '' })).toBe('https://creativecommons.org/licenses/by/2.0/');
    expect(licenseLink({ author: 'A', source: 's', license: 'CC BY-SA 4.0', licenseUrl: '' })).toBe('https://creativecommons.org/licenses/by-sa/4.0/');
    expect(licenseLink({ author: 'A', source: 's', license: 'MIT', licenseUrl: '' })).toBe('');
  });

  test('không có ảnh mang giấy phép thì không có mục ghi công', () => {
    const plain: LectureScript = { ...script, images: [], scenes: [script.scenes[0]!] };
    expect(buildPostText(i18n.getFixedT('en'), 'en', { projectName: 'P', classNames: ['A'], script: plain })).not.toContain('Credits');
  });
});

describe('ảnh bìa', () => {
  test('lấy ở cuối cảnh mở đầu (ảnh đã hiện đủ), trước cảnh sau', () => {
    expect(coverTime(timeline)).toBeCloseTo(4.95);
    expect(coverTime({ ...timeline, scenes: [{ start: 0, end: 3 }] } as unknown as LectureTimeline)).toBeCloseTo(2.95);
    expect(coverTime({ ...timeline, scenes: [] } as unknown as LectureTimeline)).toBe(0);
  });
});

describe('ShareTools', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('vi');
    download.downloadText.mockClear();
  });

  const renderTools = (showChecklist: boolean, checked = new Set<'noNames' | 'permission' | 'voiceConsent'>()) => {
    const onCheck = vi.fn();
    render(
      <ShareTools
        projectName="Bác sĩ lá đậu"
        classNames={['Lá khỏe', 'Gỉ sắt']}
        script={script}
        timeline={timeline}
        env={{} as never}
        fileStem="bac-si-la-dau-ban-ngan-9x16"
        showChecklist={showChecklist}
        checked={checked}
        onCheck={onCheck}
      />,
    );
    return onCheck;
  };

  test('tải bài đăng gợi ý đúng tên tệp', async () => {
    renderTools(false);
    await userEvent.setup().click(screen.getByRole('button', { name: /Tải bài đăng gợi ý/ }));
    expect(download.downloadText).toHaveBeenCalledWith('bac-si-la-dau-ban-ngan-9x16-bai-dang.txt', expect.stringContaining('#LUPMachine'), 'text/plain');
    expect(screen.queryByText('Kiểm tra trước khi đăng')).not.toBeInTheDocument();
  });

  test('bản ngắn: danh sách kiểm tra; mặt đã làm mờ sẵn, ba mục người làm video tự đánh dấu', async () => {
    const onCheck = renderTools(true);
    expect(screen.getByRole('checkbox', { name: /đã được làm mờ tự động/ })).toBeDisabled();
    expect(screen.getByText('Đánh dấu đủ các mục trên để xuất bản ngắn.')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('checkbox', { name: /không có họ tên thật của học sinh/ }));
    expect(onCheck).toHaveBeenCalledWith('noNames', true);
  });

  test('đánh dấu đủ thì không còn nhắc', () => {
    renderTools(true, new Set(['noNames', 'permission', 'voiceConsent']));
    expect(screen.queryByText('Đánh dấu đủ các mục trên để xuất bản ngắn.')).not.toBeInTheDocument();
  });
});
