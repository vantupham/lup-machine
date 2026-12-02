import type { TFunction } from 'i18next';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toSrt, toVtt } from '@/core/lecture/subtitles';
import type { ClassRecord, SampleRecord } from '@/storage/db';
import { Dialog } from '@/ui/Dialog';
import { downloadText } from '@/ui/download';
import { Download } from '@/ui/icons';
import type { AspectRatio, LectureLevel, LectureScript } from './lecture-script';
import { LecturePreview } from './LecturePreview';
import { useImageLecture } from './useImageLecture';
import { ExportControls } from './export/ExportControls';
import { frameLayout, type Resolution } from './render/frame-layout';
import { buildShortLecture } from './build-short-script';
import { CHECKLIST, ShareTools, type ChecklistItem } from './share/ShareTools';
import { lectureFileStem } from './export/export-plan';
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

interface ChoiceProps<V extends string> {
  readonly legend: string;
  readonly name: string;
  readonly value: V;
  readonly options: readonly { readonly value: V; readonly label: string }[];
  readonly onChange: (value: V) => void;
}

function Choice<V extends string>({ legend, name, value, options, onChange }: ChoiceProps<V>) {
  return (
    <fieldset className="space-y-1">
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-3">
        {options.map((o) => (
          <label key={o.value} className="flex items-center gap-1.5 text-sm">
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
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
  const [dialogue, setDialogue] = useState(true);
  // Hỏi–đáp: bạn nhỏ hỏi bằng giọng kiểu trẻ em, lời giảng luôn giọng người lớn cho dễ phân biệt.
  // Bản ngắn không hỏi–đáp: lời đã cô đọng, thêm câu hỏi làm video dài ra và lệch ý.
  const isDialogue = dialogue && !isShort;
  const voice = useLectureNarration(projectId, isShort ? 'short' : level, baseScript, aspect, voiceMode, isDialogue ? 'adult' : machineStyle, isDialogue, withMusic ? projectName : null);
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
        <div className="space-y-1 text-sm">
          <Choice
            legend={t('lecture.panel.format')}
            name="lecture-format"
            value={format}
            onChange={chooseFormat}
            options={[
              { value: 'full', label: t('lecture.panel.formatFull') },
              { value: 'short', label: t('lecture.panel.formatShort') },
            ]}
          />
          {isShort && <p className="text-muted">{t('lecture.panel.shortNote')}</p>}
        </div>
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          {!isShort && (
            <Choice
              legend={t('lecture.panel.aspect')}
              name="lecture-aspect"
              value={aspect}
              onChange={setAspect}
              options={[
                { value: '16:9', label: t('lecture.panel.landscape') },
                { value: '9:16', label: t('lecture.panel.portrait') },
              ]}
            />
          )}
          <Choice
            legend={t('lecture.panel.resolution')}
            name="lecture-resolution"
            value={resolution}
            onChange={setResolution}
            options={[
              { value: '720p', label: t('lecture.panel.res720') },
              { value: '1080p', label: t('lecture.panel.res1080') },
            ]}
          />
          {!isShort && (
            <Choice
              legend={t('lecture.panel.level')}
              name="lecture-level"
              value={level}
              onChange={setLevel}
              options={[
                { value: 'explore', label: t('lecture.panel.explore') },
                { value: 'expert', label: t('lecture.panel.expert') },
              ]}
            />
          )}
          <div className="space-y-1 text-sm">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={burnSubtitles} onChange={(e) => setBurnSubtitles(e.target.checked)} />
              {t('lecture.panel.burn')}
            </label>
            {!isShort && (
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={includeStudentWriting} onChange={(e) => setIncludeStudentWriting(e.target.checked)} />
                {t('lecture.panel.studentWriting')}
              </label>
            )}
          </div>
        </div>
        <div className="space-y-1 text-sm">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={withMusic} onChange={(e) => setWithMusic(e.target.checked)} />
            {t('lecture.panel.music')}
          </label>
          <Choice
            legend={t('lecture.voice.mode')}
            name="lecture-voice"
            value={voiceMode}
            onChange={setVoiceMode}
            options={[
              { value: 'none', label: t('lecture.voice.modeNone') },
              { value: 'recorded', label: t('lecture.voice.modeRecorded') },
              ...(canMachine ? [{ value: 'machine' as const, label: t('lecture.voice.modeMachine') }] : []),
            ]}
          />
          {voiceMode === 'machine' && !isShort && (
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={dialogue} onChange={(e) => setDialogue(e.target.checked)} />
              {t('lecture.voice.dialogue')}
            </label>
          )}
          {voiceMode === 'machine' && !isDialogue && (
            <Choice
              legend={t('lecture.voice.style')}
              name="lecture-voice-style"
              value={machineStyle}
              onChange={setMachineStyle}
              options={[
                { value: 'adult', label: t('lecture.voice.styleAdult') },
                { value: 'child', label: t('lecture.voice.styleChild') },
              ]}
            />
          )}
          {voiceMode === 'machine' && (isDialogue || machineStyle === 'child') && <p className="text-muted">{t('lecture.voice.styleChildNote')}</p>}
          <p className="text-muted">{t(canMachine ? 'lecture.voice.machineAbout' : 'lecture.voice.machineOnlyVi')}</p>
        </div>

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
