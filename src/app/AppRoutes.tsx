import { Route, Routes } from 'react-router-dom';
import { Layout } from './Layout';
import { HomePage } from './pages/HomePage';
import { StudioPage } from './pages/StudioPage';
import { AboutPage } from './pages/AboutPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProjectRouter } from '@/features/studio/ProjectRouter';
import { NewProjectRoute } from '@/features/studio/quick-start/NewProjectRoute';
import { LessonsPage } from '@/features/lessons/LessonsPage';
import { LessonPage } from '@/features/lessons/LessonPage';
import { WorksheetPage } from '@/features/lessons/WorksheetPage';
import { PlaygroundPage } from '@/features/playground/PlaygroundPage';
import { PlaygroundAlgoPage } from '@/features/playground/PlaygroundAlgoPage';
import { ModelCardPage } from '@/features/model-card/ModelCardPage';
import { NotebookPrintPage } from '@/features/notebook/NotebookPrintPage';
import { AssignmentPage } from '@/features/classroom/AssignmentPage';
import { TeacherPage } from '@/features/classroom/TeacherPage';
import { EthicsPage } from '@/features/ethics/EthicsPage';
import { GlossaryPage } from '@/features/glossary/GlossaryPage';
import { FaqPage } from '@/features/faq/FaqPage';
import { PATHS, routePath } from './paths';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path={routePath(PATHS.studio)} element={<StudioPage />} />
        <Route path="studio/moi/:typeSlug" element={<NewProjectRoute />} />
        <Route path="studio/:projectId" element={<ProjectRouter />} />
        <Route path="studio/:projectId/the-mo-hinh" element={<ModelCardPage />} />
        <Route path="studio/:projectId/so-tay" element={<NotebookPrintPage />} />
        <Route path="studio/:projectId/bai-tap" element={<AssignmentPage />} />
        <Route path={routePath(PATHS.teacher)} element={<TeacherPage />} />
        <Route path={routePath(PATHS.ethics)} element={<EthicsPage />} />
        <Route path={routePath(PATHS.playground)} element={<PlaygroundPage />} />
        <Route path={`${routePath(PATHS.playground)}/:algoSlug`} element={<PlaygroundAlgoPage />} />
        <Route path={routePath(PATHS.lessons)} element={<LessonsPage />} />
        <Route path={`${routePath(PATHS.lessons)}/:lessonId`} element={<LessonPage />} />
        <Route path={`${routePath(PATHS.lessons)}/:lessonId/phieu-bai-tap`} element={<WorksheetPage />} />
        <Route path={routePath(PATHS.glossary)} element={<GlossaryPage />} />
        <Route path={routePath(PATHS.faq)} element={<FaqPage />} />
        <Route path={routePath(PATHS.about)} element={<AboutPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
