/**
 * Lựa chọn của video bài giảng, gọn và dễ hiểu: mỗi nhóm là một hàng nút có icon (một chạm là chọn),
 * giải thích dài để trong chú thích khi rê chuột / giữ ngón tay, chỉ hiện một dòng ghi chú khi thật cần.
 * Bên trong vẫn là nút radio / ô đánh dấu thật (ẩn khỏi mắt) nên đọc được bằng trình đọc màn hình và bàn phím.
 */
import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { MACHINE_VOICES, type MachineVoiceId } from '@/core/tts/machine-voices';
import type { VoiceStyle } from '@/core/tts/voice-style';
import { Baby, Bot, Captions, Clapperboard, Compass, GraduationCap, MessagesSquare, Mic, Monitor, Music, NotebookPen, Presentation, Smartphone, User, VolumeX } from '@/ui/icons';
import type { AspectRatio, LectureLevel } from './lecture-script';
import type { Resolution } from './render/frame-layout';
import type { VoiceMode } from './voice/machine-voice';

type Icon = ComponentType<{ className?: string }>;

interface Option<V extends string> {
  readonly value: V;
  readonly label: string;
  readonly icon?: Icon;
  /** Giải thích hiện khi rê chuột. */
  readonly hint?: string;
}

const PILL = 'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary has-[:focus-visible]:outline-offset-2';
const ON = 'border-primary bg-primary text-primary-ink';
const OFF = 'border-rule bg-surface text-ink hover:border-primary';

/** Một hàng nút chọn một (icon + chữ ngắn), có nhãn nhóm ở đầu hàng. */
function Segmented<V extends string>({ legend, name, value, options, onChange }: { readonly legend: string; readonly name: string; readonly value: V; readonly options: readonly Option<V>[]; readonly onChange: (v: V) => void }) {
  return (
    <fieldset className="flex flex-wrap items-center gap-2">
      <legend className="sr-only">{legend}</legend>
      <span aria-hidden="true" className="w-24 shrink-0 text-xs font-semibold uppercase tracking-wide text-muted">
        {legend}
      </span>
      {options.map(({ value: v, label, icon: Icon, hint }) => (
        <label key={v} title={hint} className={`${PILL} ${value === v ? ON : OFF}`}>
          <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
          {Icon && <Icon />}
          {label}
        </label>
      ))}
    </fieldset>
  );
}

/** Nút bật / tắt có icon (bên trong là ô đánh dấu thật). */
function Toggle({ checked, onChange, icon: Icon, label, hint }: { readonly checked: boolean; readonly onChange: (v: boolean) => void; readonly icon: Icon; readonly label: string; readonly hint: string }) {
  return (
    <label title={hint} className={`${PILL} ${checked ? ON : OFF}`}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="sr-only" />
      <Icon />
      {label}
    </label>
  );
}

export interface LectureOptionsProps {
  readonly format: 'full' | 'short';
  readonly onFormat: (v: 'full' | 'short') => void;
  readonly aspect: AspectRatio;
  readonly onAspect: (v: AspectRatio) => void;
  readonly resolution: Resolution;
  readonly onResolution: (v: Resolution) => void;
  readonly level: LectureLevel;
  readonly onLevel: (v: LectureLevel) => void;
  readonly voiceMode: VoiceMode;
  readonly onVoiceMode: (v: VoiceMode) => void;
  /** Giọng máy chỉ đọc tiếng Việt. */
  readonly canMachine: boolean;
  readonly dialogue: boolean;
  readonly onDialogue: (v: boolean) => void;
  readonly machineStyle: VoiceStyle;
  readonly onMachineStyle: (v: VoiceStyle) => void;
  readonly machineVoice: MachineVoiceId;
  readonly onMachineVoice: (v: MachineVoiceId) => void;
  readonly burnSubtitles: boolean;
  readonly onBurnSubtitles: (v: boolean) => void;
  readonly withMusic: boolean;
  readonly onMusic: (v: boolean) => void;
  readonly includeStudentWriting: boolean;
  readonly onStudentWriting: (v: boolean) => void;
}

function VideoRows(p: LectureOptionsProps) {
  const { t } = useTranslation();
  const k = (key: string) => t(`lecture.options.${key}`);
  const isShort = p.format === 'short';
  return (
    <>
      <Segmented legend={k('format')} name="lecture-format" value={p.format} onChange={p.onFormat} options={[
        { value: 'full', label: k('formatFull'), icon: Presentation, hint: k('formatFullHint') },
        { value: 'short', label: k('formatShort'), icon: Clapperboard, hint: k('formatShortHint') },
      ]} />
      {!isShort && (
        <Segmented legend={k('aspect')} name="lecture-aspect" value={p.aspect} onChange={p.onAspect} options={[
          { value: '16:9', label: k('landscape'), icon: Monitor, hint: k('landscapeHint') },
          { value: '9:16', label: k('portrait'), icon: Smartphone, hint: k('portraitHint') },
        ]} />
      )}
      <Segmented legend={k('quality')} name="lecture-resolution" value={p.resolution} onChange={p.onResolution} options={[
        { value: '720p', label: k('res720'), hint: k('res720Hint') },
        { value: '1080p', label: k('res1080'), hint: k('res1080Hint') },
      ]} />
      {!isShort && (
        <Segmented legend={k('level')} name="lecture-level" value={p.level} onChange={p.onLevel} options={[
          { value: 'explore', label: k('explore'), icon: Compass, hint: k('exploreHint') },
          { value: 'expert', label: k('expert'), icon: GraduationCap, hint: k('expertHint') },
        ]} />
      )}
    </>
  );
}

function VoiceRows(p: LectureOptionsProps) {
  const { t } = useTranslation();
  const k = (key: string) => t(`lecture.options.${key}`);
  const isMachine = p.voiceMode === 'machine';
  const isDialogue = isMachine && p.dialogue && p.format !== 'short';
  return (
    <>
      <Segmented legend={k('voice')} name="lecture-voice" value={p.voiceMode} onChange={p.onVoiceMode} options={[
        { value: 'none', label: k('voiceNone'), icon: VolumeX, hint: k('voiceNoneHint') },
        { value: 'recorded', label: k('voiceRecorded'), icon: Mic, hint: k('voiceRecordedHint') },
        ...(p.canMachine ? [{ value: 'machine' as const, label: k('voiceMachine'), icon: Bot, hint: k('voiceMachineHint') }] : []),
      ]} />
      {isMachine && (
        <Segmented legend={k('narrator')} name="lecture-narrator" value={p.machineVoice} onChange={p.onMachineVoice} options={MACHINE_VOICES.map((v) => ({
          value: v.id,
          label: v.name,
          hint: k(v.gender === 'male' ? 'narratorMale' : 'narratorFemale'),
        }))} />
      )}
      {isMachine && (
        <div className="flex flex-wrap items-center gap-2 sm:pl-[6.5rem]">
          {p.format !== 'short' && <Toggle checked={p.dialogue} onChange={p.onDialogue} icon={MessagesSquare} label={k('dialogue')} hint={k('dialogueHint')} />}
          {!isDialogue && (
            <Segmented legend={k('voiceStyle')} name="lecture-voice-style" value={p.machineStyle} onChange={p.onMachineStyle} options={[
              { value: 'adult', label: k('styleAdult'), icon: User },
              { value: 'child', label: k('styleChild'), icon: Baby, hint: k('styleChildHint') },
            ]} />
          )}
        </div>
      )}
    </>
  );
}

/** Các lựa chọn của video: định dạng, khổ, chất lượng, mức chi tiết, giọng đọc, và các nút bật / tắt thêm. */
export function LectureOptions(p: LectureOptionsProps) {
  const { t } = useTranslation();
  const k = (key: string) => t(`lecture.options.${key}`);
  const isMachine = p.voiceMode === 'machine';
  const isShort = p.format === 'short';
  const usesChildVoice = isMachine && ((p.dialogue && p.format !== 'short') || p.machineStyle === 'child');
  return (
    <div className="space-y-2.5 rounded border border-rule bg-surface p-3">
      <VideoRows {...p} />
      <VoiceRows {...p} />
      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="sr-only">{k('extras')}</legend>
        <span aria-hidden="true" className="w-24 shrink-0 text-xs font-semibold uppercase tracking-wide text-muted">
          {k('extras')}
        </span>
        <Toggle checked={p.burnSubtitles} onChange={p.onBurnSubtitles} icon={Captions} label={k('subtitles')} hint={k('subtitlesHint')} />
        <Toggle checked={p.withMusic} onChange={p.onMusic} icon={Music} label={k('music')} hint={k('musicHint')} />
        {p.format !== 'short' && <Toggle checked={p.includeStudentWriting} onChange={p.onStudentWriting} icon={NotebookPen} label={k('studentWriting')} hint={k('studentWritingHint')} />}
      </fieldset>
      {/* Chỉ một dòng ghi chú khi thật cần: bản ngắn gồm gì, giọng máy (tải lần đầu, chỉ tiếng Việt), giọng kiểu trẻ em không phải giọng thật. */}
      {(isShort || isMachine || !p.canMachine) && (
        <p className="text-xs text-muted">
          {[isShort && t('lecture.panel.shortNote'), isMachine && k('machineNote'), !p.canMachine && k('machineOnlyVi'), usesChildVoice && k('childNote')].filter(Boolean).join(' ')}
        </p>
      )}
    </div>
  );
}
