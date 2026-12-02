import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { VoiceStyle } from '@/core/tts/voice-style';
import { getErrorMessage } from '@/ui/error-message';
import type { LectureVoiceLevel } from '@/storage/repositories/lecture-voice-repository';
import type { AspectRatio, LectureScene, LectureScript } from '../lecture-script';
import { buildTimeline, lineSecondsWithVoices, type LectureTimeline } from '../script-timeline';
import { sceneText, useLectureVoices, type SceneVoice } from './useLectureVoices';
import { useVoiceRecorder, type RecordingTarget } from './useVoiceRecorder';
import { addVoiceCredits, machineRequests, voiceCredits, type VoiceMode } from './machine-voice';
import { useMachineVoices } from './useMachineVoices';
import { mixNarration, toAudioBuffer } from './voice-audio.browser';

const NO_VOICES: ReadonlyMap<string, SceneVoice> = new Map();

/** Chốt lúc bắt đầu thu: lưu đúng mức chi tiết và đúng lời đã đọc, dù sau đó người dùng đổi lựa chọn. */
interface VoiceTarget extends RecordingTarget {
  readonly level: LectureVoiceLevel;
  readonly text: string;
}

type Mixed = { readonly timeline: LectureTimeline; readonly buffer: AudioBuffer | null } | { readonly timeline: LectureTimeline; readonly error: string };

const NO_REQUESTS: readonly never[] = [];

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
  machineStyle: VoiceStyle = 'adult',
) {
  const { t } = useTranslation();
  const voices = useLectureVoices(projectId, level);
  const recorder = useVoiceRecorder<VoiceTarget>(voices.save);
  const recorded = mode === 'none' ? NO_VOICES : voices.voices;

  // Giọng máy chỉ đọc cảnh chưa thu; chờ đọc xong danh sách bản thu để không đọc thừa cảnh đã thu.
  const requests = useMemo(
    () => (mode === 'machine' && baseScript && !voices.isLoading ? machineRequests(baseScript, new Set(recorded.keys())) : NO_REQUESTS),
    [mode, baseScript, voices.isLoading, recorded],
  );
  const machine = useMachineVoices(requests, mode === 'machine', machineStyle);
  const machineBuffers = useMemo(() => new Map([...machine.audio].map(([id, a]) => [id, toAudioBuffer(a.samples, a.sampleRate)])), [machine.audio]);
  /** Giọng dùng cho từng cảnh: bản thu luôn được ưu tiên, giọng máy chỉ lấp cảnh còn trống. */
  const active = useMemo(() => {
    const byScene = new Map<string, AudioBuffer>(machineBuffers);
    recorded.forEach((voice, id) => byScene.set(id, voice.buffer));
    return byScene;
  }, [machineBuffers, recorded]);
  const script = useMemo(
    () => (baseScript && machineBuffers.size > 0 ? addVoiceCredits(baseScript, voiceCredits(t, machineStyle), t('lecture.voice.creditsTitle')) : baseScript),
    [baseScript, machineBuffers.size, t, machineStyle],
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

  const [mixed, setMixed] = useState<Mixed | null>(null);
  useEffect(() => {
    if (!timeline) return;
    let isActive = true;
    mixNarration(timeline, byIndex).then(
      (buffer) => isActive && setMixed({ timeline, buffer }),
      (e: unknown) => {
        console.error('Không trộn được giọng đọc', e);
        if (isActive) setMixed({ timeline, error: getErrorMessage(e) });
      },
    );
    return () => {
      isActive = false;
    };
  }, [timeline, byIndex]);

  const current = mixed && mixed.timeline === timeline ? mixed : null;
  const narration = current && 'buffer' in current ? current.buffer : null;
  const mixError = current && 'error' in current ? current.error : null;
  const voicedScenes = byIndex.size;
  /** Đang tải bản thu, đang tạo giọng máy hoặc đang trộn: tạm chưa xuất (tránh xuất nhầm video thiếu lời). */
  const isPreparing = mode !== 'none' && (voices.isLoading || machine.isPreparing || (voicedScenes > 0 && current === null));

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
    machineStatus: machine.status,
    retryMachine: machine.retry,
  };
}
