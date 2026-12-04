import type { TFunction } from 'i18next';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toSrt, toVtt } from '@/core/lecture/subtitles';
import type { ClassRecord, SampleRecord } from '@/storage/db';
import { Dialog } from '@/ui/Dialog';
import { downloadText } from '@/ui/download';
import { Download } from '@/ui/icons';
import type { AspectRatio, LectureLevel, LectureScript } from './lecture-script';
import { LectureOptions } from './LectureOptions';
import { LecturePreview } from './LecturePreview';
import { useImageLecture } from './useImageLecture';
import { ExportControls } from './export/ExportControls';
import { frameLayout, type Resolution } from './render/frame-layout';
import { buildShortLecture } from './build-short-script';
import { CHECKLIST, ShareTools, type ChecklistItem } from './share/ShareTools';
import { lectureFileStem } from './export/export-plan';
import { DEFAULT_MACHINE_VOICE, type MachineVoiceId } from '@/core/tts/machine-voices';
import type { VoiceStyle } from '@/core/tts/voice-style';
import { canUseMachineVoice, type VoiceMode } from './voice/machine-voice';
import { MachineVoiceStatus } from './voice/MachineVoiceStatus';
import { useLectureNarration } from './voice/useLectureNarration';
import { VoiceScenes } from './voice/VoiceScenes';

interface LecturePanelProps {
  readonly projectId: string;
  readonly projectName: string;
  readonly classes: readonly ClassRecord[];
  readonly samples: readonly SampleRecord[];
  readonly onClose: () => void;
}

/** Câu tóm tắt video có giọng ở bao nhiêu cảnh (giọng thu, giọng máy) hay chỉ có phụ đề. */
function voiceNote(t: TFunction, script: LectureScript, voiced: number, machine: number): string {
  if (voiced === 0) return t('lecture.panel.silentNote');
  if (machine > 0) return t('lecture.panel.mixedNote', { recorded: voiced - machine, machine });
  return t('lecture.panel.voicedNote', { done: voiced, total: script.scenes.filter((s) => s.lines.length > 0).length });
}

/** Hộp thoại "Video bài giảng" của dự án ảnh: chọn khổ, mức chi tiết, xem trước, tải phụ đề. */
export function LecturePanel({ projectId, projectName, classes, samples, onClose }: LecturePanelProps) {
  const { t, i18n } = useTranslation();
  const [aspect, setAspect] = useState<AspectRatio>('16:9');
  const [format, setFormat] = useState<'full' | 'short'>('full');
  const [resolution, setResolution] = useState<Resolution>('720p');
  /** Nhạc nền và hiệu ứng: mặc định bật ở bản ngắn (mạng xã hội), tắt ở bài giảng trên lớp. */
  const [withMusic, setWithMusic] = useState(false);
  const [level, setLevel] = useState<LectureLevel>('explore');
  const isShort = format === 'short';
  /** Khổ và độ phân giải người dùng đã chọn cho bài giảng đầy đủ: quay lại từ bản ngắn thì trả lại đúng như cũ. */
  const [fullChoice, setFullChoice] = useState<{ readonly aspect: AspectRatio; readonly resolution: Resolution }>({ aspect: '16:9', resolution: '720p' });
  /** Bản ngắn luôn dọc 9:16 (đăng mạng xã hội), mặc định Full HD. */
  const chooseFormat = (next: 'full' | 'short') => {
    if (next === format) return;
    setFormat(next);
    setWithMusic(next === 'short');
    if (next === 'short') {
      setFullChoice({ aspect, resolution });
      setAspect('9:16');
      setResolution('1080p');
    } else {
      setAspect(fullChoice.aspect);
      setResolution(fullChoice.resolution);
    }
  };
  const [burnSubtitles, setBurnSubtitles] = useState(true);
  const [includeStudentWriting, setIncludeStudentWriting] = useState(false);
  const [chosenVoice, setVoiceMode] = useState<VoiceMode>('recorded');
  const canMachine = canUseMachineVoice(i18n.language);
  // Đổi ngôn ngữ sang tiếng Anh khi đang chọn giọng máy (chỉ đọc tiếng Việt): quay về giọng thu.
  const voiceMode: VoiceMode = chosenVoice === 'machine' && !canMachine ? 'recorded' : chosenVoice;
  // Bản ngắn dựng từ lời dễ hiểu (Khám phá), không đưa chữ học sinh viết lên mạng xã hội.
  const lecture = useImageLecture(projectId, projectName, classes, samples, { level: isShort ? 'explore' : level, includeStudentWriting: isShort ? false : includeStudentWriting });
  const baseScript = useMemo(() => (isShort ? buildShortLecture(lecture.script, t, i18n.language) : lecture.script), [isShort, lecture.script, t, i18n.language]);
  const [machineStyle, setMachineStyle] = useState<VoiceStyle>('adult');
  const [machineVoice, setMachineVoice] = useState<MachineVoiceId>(DEFAULT_MACHINE_VOICE);
  const [dialogue, setDialogue] = useState(true);
  // Hỏi–đáp: bạn nhỏ hỏi bằng giọng kiểu trẻ em, lời giảng luôn giọng người lớn cho dễ phân biệt.
  // Bản ngắn không hỏi–đáp: lời đã cô đọng, thêm câu hỏi làm video dài ra và lệch ý.
  const isDialogue = dialogue && !isShort;
  const voice = useLectureNarration(projectId, isShort ? 'short' : level, baseScript, aspect, voiceMode, { style: isDialogue ? 'adult' : machineStyle, voice: machineVoice }, isDialogue, withMusic ? projectName : null);
  /** Kịch bản đã thêm ghi công giọng máy (nếu video dùng giọng máy). */
  const script = voice.script;
  const timeline = voice.timeline;
  /** Khung xuất video theo độ phân giải đã chọn (xem trước luôn vẽ 720p cho nhẹ). */
  const env = useMemo(() => ({ t, language: i18n.language, layout: frameLayout(aspect, resolution), images: lecture.images }), [t, i18n.language, aspect, resolution, lecture.images]);
  /** Bản ngắn sẽ đăng công khai: người làm video tự xác nhận quyền riêng tư trước khi xuất. */
  const [checked, setChecked] = useState<ReadonlySet<ChecklistItem>>(new Set());
  const onCheck = (item: ChecklistItem, value: boolean) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (value) next.add(item);
      else next.delete(item);
      return next;
    });
  const isChecklistDone = !isShort || CHECKLIST.every((item) => checked.has(item));
  /** Chờ ảnh thu nhỏ và soi kỹ xong để video xuất ra có đủ cảnh, đủ ảnh. */
  const isReadyToExport =
    isChecklistDone && lecture.imagesPhase !== 'loading' && lecture.camPhase !== 'loading' && lecture.deepStatus.phase !== 'running' && !voice.isPreparing && (voice.recorder.phase === 'idle' || voice.recorder.phase === 'error');

  const download = (kind: 'srt' | 'vtt') => {
    if (!timeline) return;
    const name = `${lectureFileStem(projectName, aspect, format)}.${kind}`;
    downloadText(name, kind === 'srt' ? toSrt(timeline.cues) : toVtt(timeline.cues), kind === 'srt' ? 'application/x-subrip' : 'text/vtt');
  };

  return (
    <Dialog title={t('lecture.panel.title')} subtitle={t('lecture.panel.lead')} closeLabel={t('lecture.panel.close')} onClose={onClose}>
      <div className="space-y-4">
        <LectureOptions
          format={format}
          onFormat={chooseFormat}
          aspect={aspect}
          onAspect={setAspect}
          resolution={resolution}
          onResolution={setResolution}
          level={level}
          onLevel={setLevel}
          voiceMode={voiceMode}
          onVoiceMode={setVoiceMode}
          canMachine={canMachine}
          dialogue={dialogue}
          onDialogue={setDialogue}
          machineStyle={machineStyle}
          onMachineStyle={setMachineStyle}
          machineVoice={machineVoice}
          onMachineVoice={setMachineVoice}
          burnSubtitles={burnSubtitles}
          onBurnSubtitles={setBurnSubtitles}
          withMusic={withMusic}
          onMusic={setWithMusic}
          includeStudentWriting={includeStudentWriting}
          onStudentWriting={setIncludeStudentWriting}
        />

        <div className="space-y-1 text-sm" aria-live="polite">
          {lecture.deepStatus.phase === 'running' && <p>{t('lecture.panel.checking', { done: lecture.deepStatus.done, total: lecture.deepStatus.total })}</p>}
          {lecture.deepError && <p className="text-danger">{t('lecture.panel.checkError', { message: lecture.deepError })}</p>}
          {!lecture.hasEvaluation && <p className="text-muted">{t('lecture.panel.noEvaluation')}</p>}
          {lecture.imagesFailed && <p className="text-muted">{t('lecture.panel.thumbsError')}</p>}
          {voice.voicesError && <p className="text-danger">{t('lecture.voice.loadError', { message: voice.voicesError })}</p>}
          {voice.skippedVoices > 0 && <p className="text-danger">{t('lecture.voice.skipped', { count: voice.skippedVoices })}</p>}
        </div>
        {/* Ngoài vùng aria-live: không đọc to từng cảnh "đang đọc 3/17"; lỗi tự báo bằng role="alert". */}
        <div className="text-sm">
          <MachineVoiceStatus status={voice.machineStatus} onRetry={voice.retryMachine} />
        </div>

        {script && timeline && (
          <>
            <LecturePreview script={script} timeline={timeline} aspect={aspect} burnSubtitles={burnSubtitles} images={lecture.images} imagesPhase={lecture.imagesPhase} narration={voice.narration} />
            <ExportControls job={{ projectName, aspect, script, timeline, burnSubtitles, env, narration: voice.narration }} isReady={isReadyToExport} blockedReason={isChecklistDone ? null : t('lecture.share.exportBlocked')} />
            <p className="text-sm text-muted">{voiceNote(t, script, voice.voicedScenes, voice.machineScenes.size)}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => download('srt')}>
                <Download /> {t('lecture.panel.downloadSrt')}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => download('vtt')}>
                <Download /> {t('lecture.panel.downloadVtt')}
              </button>
            </div>
            <p className="text-sm text-muted">{t('lecture.panel.privacyNote')}</p>
            <ShareTools
              projectName={projectName}
              classNames={classes.map((c) => c.name)}
              script={script}
              timeline={timeline}
              env={env}
              fileStem={lectureFileStem(projectName, aspect, format)}
              showChecklist={isShort}
              checked={checked}
              onCheck={onCheck}
            />
            <VoiceScenes script={script} voices={voice.voices} machineScenes={voice.machineScenes} recorder={voice.recorder} onRecord={voice.record} onStop={voice.stop} onRemove={voice.remove} />
          </>
        )}
      </div>
    </Dialog>
  );
}
