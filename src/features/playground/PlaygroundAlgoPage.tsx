import type { ComponentType } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ExactBadge } from '@/ui/ExactBadge';
import { NotFoundPage } from '@/app/pages/NotFoundPage';
import { algoFromSlug, type PlaygroundAlgo } from './catalog';
import { KnnPlayground } from './knn/KnnPlayground';
import { TreePlayground } from './tree/TreePlayground';
import { RegressionPlayground } from './regression/RegressionPlayground';
import { GradientPlayground } from './gradient/GradientPlayground';
import { KmeansPlayground } from './kmeans/KmeansPlayground';
import { NeuralPlayground } from './neural/NeuralPlayground';
import { BackLink } from '@/ui/BackLink';
import { AlgoExplainer } from './AlgoExplainer';
import { PATHS } from '@/app/paths';
import { PageShareButton } from '@/app/share/ShareButton';

const PLAYGROUNDS: Readonly<Record<PlaygroundAlgo, ComponentType>> = {
  knn: KnnPlayground,
  'decision-tree': TreePlayground,
  'linear-regression': RegressionPlayground,
  'gradient-descent': GradientPlayground,
  'k-means': KmeansPlayground,
  'neural-network': NeuralPlayground,
};

export function PlaygroundAlgoPage() {
  const { t } = useTranslation();
  const algo = algoFromSlug(useParams().algoSlug);
  if (!algo) return <NotFoundPage />;
  const Playground = PLAYGROUNDS[algo];

  return (
    <div className="space-y-6">
      <BackLink to={PATHS.playground}>{t('playground.back')}</BackLink>
      <header className="max-w-3xl space-y-2">
        <h1 className="font-display text-3xl font-bold">{t(`playground.algos.${algo}.name`)}</h1>
        <p className="text-muted">{t(`playground.algos.${algo}.intro`)}</p>
        <div className="flex flex-wrap items-center gap-4">
          <ExactBadge label={t('playground.exact')} hint={t(`playground.algos.${algo}.exactHint`)} />
          <PageShareButton />
        </div>
      </header>
      <Playground />
      <AlgoExplainer algo={algo} />
    </div>
  );
}
