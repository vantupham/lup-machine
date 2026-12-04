import { useMemo, useState } from 'react';
import { ModelCardLink } from '@/features/model-card/ModelCardLink';
import { NotebookProvider } from '@/features/notebook/NotebookContext';
import { NotebookPrintLink } from '@/features/notebook/NotebookPrintLink';
import { ProjectTitle } from '@/features/studio/ProjectTitle';
import { AssignmentBanner } from '@/features/classroom/AssignmentBanner';
import { useTranslation } from 'react-i18next';
import { prepareVectors } from '@/core/ml/vector-classifier';
import { checkAudioQuality, peakAmplitude } from '@/core/audio/audio-quality';
import { RangeField } from '@/features/playground/controls';
import { clipSamples } from '@/storage/repositories/audio-repository';
import { StudioStep as Step } from '../StudioStep';
import { StepBar, studioStepTargets } from '../StepBar';
import { AudioDataSection } from './AudioDataSection';
import { AudioInspector } from './AudioInspector';
import { AudioModelLab } from './AudioModelLab';
import { useAudioProject } from './useAudioProject';
import { BackLink } from '@/ui/BackLink';
import { datasetFingerprint } from '@/core/data/fingerprint';
import type { ClassRecord } from '@/storage/db';
import { useModeSwitch } from '@/ui/mode-store';
import { StepDetails } from '../StepDetails';
import { useVectorModel } from '../quick/useVectorModel';
import type { TrialBase } from '@/features/trials/useVectorTrial';
import { useAudioData } from './useAudioData';
import { AudioQuickWorkspace } from './quick/AudioQuickWorkspace';
import { TermText } from '@/ui/term/TermText';
import { VectorLectureButton } from '@/features/lecture/trial/VectorLectureButton';
import { audioDescriber } from '@/features/lecture/trial/audio-describer';

/** Id tiêu đề 6 bước trên trang, cho thanh các bước. */
const STEP_TARGETS = studioStepTargets('audio');
const NO_CLASSES: readonly ClassRecord[] = [];

export function AudioProjectPage({ projectId }: { readonly projectId: string }) {
  const { t } = useTranslation();
  const { state, reload, features, dataset, audio } = useAudioProject(projectId);
  const [testRatio, setTestRatio] = useState(0.2);
  const [seed, setSeed] = useState(1);

  const classes = state.status === 'ready' ? state.classes : null;
  const clips = state.status === 'ready' ? state.clips : null;
  const usable = useMemo(() => (clips && classes ? clips.filter((c) => classes.some((k) => k.id === c.classId)) : []), [clips, classes]);
  const issues = useMemo(
    () => (classes ? checkAudioQuality(usable.map((c) => ({ label: classes.find((k) => k.id === c.classId)?.name ?? '', peak: peakAmplitude(clipSamples(c)) })), classes.map((c) => c.name)) : []),
    [usable, classes],
  );
  const problems = useMemo(() => issues.map((issue) => t(`audio.quality.${issue.kind}`, issue)), [issues, t]);
  const actions = useAudioData({ projectId, classes: classes ?? NO_CLASSES, dataset, audio, onChanged: reload });
  const prepared = useMemo(() => {
    if (!classes) return null;
    const used = classes.filter((c) => usable.some((clip) => clip.classId === c.id));
    const examples = usable.map((clip) => ({ id: clip.id, label: used.findIndex((c) => c.id === clip.classId), features: features.get(clip.id) as Float32Array }));
    return prepareVectors(examples, used.map((c) => c.name), { testRatio, seed });
  }, [classes, usable, features, testRatio, seed]);

  const data = prepared?.ok ? prepared.data : null;
  const dataKey = JSON.stringify([usable.map((c) => `${c.id}:${c.classId}`), (classes ?? NO_CLASSES).map((c) => c.name), testRatio, seed]);
  const trialBase: TrialBase | null = data && classes
    ? {
        split: { testRatio, seed },
        data: {
          fingerprint: datasetFingerprint(classes.map((c) => c.id), usable.map((c) => ({ id: c.id, classId: c.classId, split: '' }))),
          train: data.train.ys.length,
          test: data.test.ys.length,
          classNames: data.classNames,
        },
      }
    : null;
  const lab = useVectorModel(projectId, trialBase, data, dataKey);
  useModeSwitch();

  if (state.status === 'loading') return <p className="text-muted">{t('tabular.loading')}</p>;
  if (state.status === 'not-found') return <p role="alert">{t('project.notFound')}</p>;
  if (state.status === 'error') return <p role="alert" className="text-danger">{t('project.loadError')}</p>;

  const trainSamples = (id: string) => {
    const clip = state.clips.find((c) => c.id === id);
    return clip ? clipSamples(clip) : null;
  };

  return (
    <NotebookProvider projectId={projectId} projectType="audio">
    <div className="space-y-8">
      <header className="space-y-2">
        <BackLink to="/studio">{t('project.back')}</BackLink>
        <p className="text-sm text-muted">{t('studio.types.audio')}</p>
        <ProjectTitle projectId={projectId} name={state.project.name} onRenamed={() => void reload()} />
        <AssignmentBanner projectId={projectId} />
        <div className="flex flex-wrap gap-2">
          <ModelCardLink projectId={projectId} />
          <NotebookPrintLink projectId={projectId} />
          {data && <VectorLectureButton projectId={projectId} projectName={state.project.name} data={data} lab={lab} problems={problems} describe={audioDescriber} />}
        </div>
        <p className="max-w-3xl text-muted"><TermText text={t('audio.lead')} /></p>
      </header>

      <StepBar targets={STEP_TARGETS} />

      <StepDetails
        quick={
          <AudioQuickWorkspace classes={state.classes} clips={usable} actions={actions} lab={lab} prepareError={prepared && !prepared.ok ? prepared.error : null} />
        }
      >

      <Step n={1} id="audio-step-data" notebook="data" title={t('audio.steps.data')} done={data !== null}>
        <AudioDataSection classes={state.classes} clips={state.clips} actions={actions} />
      </Step>

      {state.clips.length > 0 && (
        <Step n={2} id="audio-step-check" notebook="check" title={t('audio.steps.check')}>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <RangeField label={t('tabular.setup.testRatio')} value={testRatio} min={0.1} max={0.5} step={0.05} onChange={setTestRatio} format={(v) => `${Math.round(v * 100)}%`} />
              <div className="flex items-center gap-3 text-sm">
                <span className="text-muted">{t('tabular.setup.seed', { seed })}</span>
                <button type="button" className="btn btn-ghost px-3 py-1 text-sm" onClick={() => setSeed(seed + 1)}>{t('tabular.setup.reshuffle')}</button>
              </div>
            </div>
            <section aria-labelledby="audio-quality-title" className="lab-card p-4">
              <h3 id="audio-quality-title" className="font-semibold">{t('tabular.quality.title')}</h3>
              {prepared && !prepared.ok && <p role="alert" className="mt-2 text-sm text-danger">{t(`audio.prepareErrors.${prepared.error.code}`, prepared.error)}</p>}
              {issues.length === 0 && prepared?.ok && <p className="mt-2 text-sm text-accent">{t('tabular.quality.none')}</p>}
              {issues.length > 0 && (
                <ul className="mt-2 space-y-2 text-sm" data-testid="audio-issues">
                  {issues.map((issue, i) => <li key={i} className="border-l-4 border-warning pl-2">{t(`audio.quality.${issue.kind}`, issue)}</li>)}
                </ul>
              )}
            </section>
          </div>
        </Step>
      )}

      {state.clips.length > 0 && (
        <Step n={3} id="audio-step-represent" notebook="represent" title={t('audio.steps.represent')}>
          <AudioInspector classes={state.classes} clips={usable} />
        </Step>
      )}

      {data && <AudioModelLab projectName={state.project.name} lab={lab} data={data} trainSamples={trainSamples} />}
      </StepDetails>
    </div>
    </NotebookProvider>
  );
}
