import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DEFAULT_MACHINE_VOICE, type MachineVoiceId } from '@/core/tts/machine-voices';
import type { VoiceStyle } from '@/core/tts/voice-style';
import { getErrorMessage } from '@/ui/error-message';
import type { LectureVoiceLevel } from '@/storage/repositories/lecture-voice-repository';
import type { AspectRatio, LectureScene, LectureScript } from '../lecture-script';
import { buildTimeline, lineSecondsWithVoices, type LectureTimeline } from '../script-timeline';
import { sceneText, useLectureVoices, type SceneVoice } from './useLectureVoices';
import { useVoiceRecorder, type RecordingTarget } from './useVoiceRecorder';
import { addVoiceCredits, machineRequests, voiceCredits, withDialogue, type VoiceMode } from './machine-voice';
import { useMachineVoices } from './useMachineVoices';
import { seedOf } from '@/core/lecture/soundtrack';
import { sceneCallout } from '../render/frame-style';
import { mixNarration, toAudioBuffer, type SoundtrackOptions } from './voice-audio.browser';

const NO_VOICES: ReadonlyMap<string, SceneVoice> = new Map();

/** Chốt lúc bắt đầu thu: lưu đúng mức chi tiết và đúng lời đã đọc, dù sau đó người dùng đổi lựa chọn. */
interface VoiceTarget extends RecordingTarget {
  readonly level: LectureVoiceLevel;
  readonly text: string;
}

type Mixed = { readonly timeline: LectureTimeline; readonly buffer: AudioBuffer | null } | { readonly timeline: LectureTimeline; readonly error: string };

const NO_REQUESTS: readonly never[] = [];

export interface MachineVoicing {
  readonly style: VoiceStyle;
  readonly voice: MachineVoiceId;
}

const DEFAULT_VOICING: MachineVoicing = { style: 'adult', voice: DEFAULT_MACHINE_VOICE };
/** Nhãn con số bật lên ở khoảng 24% thời lượng cảnh (xem calloutPop): "ting" đúng lúc đó. */
const CHIME_AT = 0.24;

/**
 * Giọng đọc của video: bản thu từng cảnh (lưu trên máy), giọng máy cho cảnh chưa thu (nếu chọn),
 * mốc thời gian theo độ dài giọng thật, và một dải lời đọc đã trộn sẵn cho phần xem trước và tệp xuất ra.
 * Trả về cả `script` đã thêm ghi công giọng máy khi video có dùng giọng máy.
 */
export function useLectureNarration(
  projectId: string,
  level: LectureVoiceLevel,
  baseScript: LectureScript | null,
  aspect: AspectRatio,
  mode: VoiceMode,
  /** Người đọc và kiểu giọng của giọng máy (lời giảng; câu hỏi của bạn nhỏ luôn kiểu trẻ em, cùng người đọc). */
  machine: MachineVoicing = DEFAULT_VOICING,
  /** Hỏi–đáp: bạn nhỏ hỏi (giọng máy kiểu trẻ em), lời giảng trả lời. Chỉ khi dùng giọng máy. */
  dialogue = false,
  /**
   * Nhạc nền và hiệu ứng âm thanh (tự tạo): chuỗi chọn giai điệu (vd. tên dự án); null là tắt.
   * Là chuỗi, không phải object: object mới mỗi lần vẽ sẽ làm trộn lại liên tục (vòng lặp vô tận).
   */
  musicSeed: string | null = null,
) {
  const { t, i18n } = useTranslation();
  const voices = useLectureVoices(projectId, level);
  const recorder = useVoiceRecorder<VoiceTarget>(voices.save);
  const recorded = mode === 'none' ? NO_VOICES : voices.voices;

  const isDialogue = mode === 'machine' && dialogue;
  // Hỏi–đáp chỉ thêm câu hỏi vào cảnh chưa thu (bản thu giữ đúng lời đã đọc).
  const voicedScript = useMemo(
    () => (isDialogue && baseScript && !voices.isLoading ? withDialogue(baseScript, new Set(recorded.keys()), t) : baseScript),
    [isDialogue, baseScript, voices.isLoading, recorded, t],
  );
  // Giọng máy chỉ đọc cảnh chưa thu; chờ đọc xong danh sách bản thu để không đọc thừa cảnh đã thu.
  const requests = useMemo(
    () => (mode === 'machine' && voicedScript && !voices.isLoading ? machineRequests(voicedScript, new Set(recorded.keys())) : NO_REQUESTS),
    [mode, voicedScript, voices.isLoading, recorded],
  );
  const { style: machineStyle, voice: machineVoice } = machine;
  const machineVoices = useMachineVoices(requests, mode === 'machine', machineStyle, machineVoice);
  const machineBuffers = useMemo(() => new Map([...machineVoices.audio].map(([id, a]) => [id, toAudioBuffer(a.samples, a.sampleRate)])), [machineVoices.audio]);
  /** Giọng dùng cho từng cảnh: bản thu luôn được ưu tiên, giọng máy chỉ lấp cảnh còn trống. */
  const active = useMemo(() => {
    const byScene = new Map<string, AudioBuffer>(machineBuffers);
    recorded.forEach((voice, id) => byScene.set(id, voice.buffer));
    return byScene;
  }, [machineBuffers, recorded]);
  // Có giọng kiểu trẻ em (chọn kiểu trẻ em, hoặc bạn nhỏ hỏi trong hỏi–đáp): ghi công ghi rõ đã nâng cao độ.
  const creditStyle: VoiceStyle = isDialogue ? 'child' : machineStyle;
  const script = useMemo(
    () => (voicedScript && machineBuffers.size > 0 ? addVoiceCredits(voicedScript, voiceCredits(t, creditStyle), t('lecture.voice.creditsTitle')) : voicedScript),
    [voicedScript, machineBuffers.size, t, creditStyle],
  );

  const timeline = useMemo<LectureTimeline | null>(() => {
    if (!script) return null;
    const durations = script.scenes.map((s) => active.get(s.id)?.duration ?? null);
    const hasAny = durations.some((d) => d !== null);
    return buildTimeline(script, aspect, hasAny ? lineSecondsWithVoices(script, durations) : undefined);
  }, [script, aspect, active]);

  /** Chỉ cảnh có trong kịch bản hiện tại mới được trộn (bản thu của cảnh đã bị bỏ thì không tính). */
  const byIndex = useMemo(() => {
    const map = new Map<number, AudioBuffer>();
    script?.scenes.forEach((scene, i) => {
      const buffer = active.get(scene.id);
      if (buffer) map.set(i, buffer);
    });
    return map;
  }, [script, active]);

  /** "Ting" lúc con số chính của cảnh bật lên (cùng thời điểm với nhãn trên hình). */
  const soundtrack = useMemo<SoundtrackOptions | null>(() => {
    if (musicSeed === null || !script || !timeline) return null;
    const chimeTimes = timeline.scenes.flatMap((s, i) => {
      const scene = script.scenes[i];
      return scene && sceneCallout(scene.visual, i18n.language) ? [s.start + CHIME_AT * ((timeline.scenes[i + 1]?.start ?? s.end) - s.start)] : [];
    });
    return { chimeTimes, seed: seedOf(musicSeed) };
  }, [musicSeed, script, timeline, i18n.language]);

  const [mixed, setMixed] = useState<Mixed | null>(null);
  useEffect(() => {
    if (!timeline) return;
    let isActive = true;
    mixNarration(timeline, byIndex, soundtrack).then(
      (buffer) => isActive && setMixed({ timeline, buffer }),
      (e: unknown) => {
        console.error('Không trộn được giọng đọc', e);
        if (isActive) setMixed({ timeline, error: getErrorMessage(e) });
      },
    );
    return () => {
      isActive = false;
    };
  }, [timeline, byIndex, soundtrack]);

  const current = mixed && mixed.timeline === timeline ? mixed : null;
  const narration = current && 'buffer' in current ? current.buffer : null;
  const mixError = current && 'error' in current ? current.error : null;
  const voicedScenes = byIndex.size;
  /** Đang tải bản thu, đang tạo giọng máy hoặc đang trộn: tạm chưa xuất (tránh xuất nhầm video thiếu lời). */
  const isPreparing =
    (mode !== 'none' && (voices.isLoading || machineVoices.isPreparing || (voicedScenes > 0 && current === null))) || (soundtrack !== null && current === null);

  return {
    voices: voices.voices,
    voicesError: voices.error ?? mixError,
    skippedVoices: voices.skipped,
    recorder: recorder.state,
    record: (scene: LectureScene) => void recorder.start({ sceneId: scene.id, level, text: sceneText(scene) }),
    stop: recorder.stop,
    remove: (scene: LectureScene) => void voices.remove(scene.id).catch((e: unknown) => console.error('Không xóa được bản thu', e)),
    script,
    timeline,
    narration: mixError ? null : narration,
    isPreparing,
    voicedScenes: mixError ? 0 : voicedScenes,
    /** Cảnh đọc bằng giọng máy (theo id cảnh). */
    machineScenes: machineBuffers,
    machineStatus: machineVoices.status,
    retryMachine: machineVoices.retry,
  };
}
