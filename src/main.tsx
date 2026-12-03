import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from './app/AppRoutes';
import { legacyHashToPath } from './app/legacy-hash';
import { RepositoriesProvider, type Repositories } from './storage/repository-context';
import { createDexieProjectRepository } from './storage/repositories/project-repository';
import { createDexieDatasetRepository } from './storage/repositories/dataset-repository';
import { createDexieExperimentRepository } from './storage/repositories/experiment-repository';
import { createDexieTableRepository } from './storage/repositories/table-repository';
import { createDexieAudioRepository } from './storage/repositories/audio-repository';
import { createDexiePoseRepository } from './storage/repositories/pose-repository';
import { createDexieProjectFileRepository } from './storage/repositories/project-file-repository';
import { createDexieModelCardRepository } from './storage/repositories/model-card-repository';
import { createDexieAssignmentRepository } from './storage/repositories/assignment-repository';
import { createDexieSubmissionRepository } from './storage/repositories/submission-repository';
import { createDexieNotebookRepository } from './storage/repositories/notebook-repository';
import { createDexieTrialRepository } from './storage/repositories/trial-repository';
import { createDexieLectureVoiceRepository } from './storage/repositories/lecture-voice-repository';
import { LupDatabase } from './storage/db';
import { initialLanguage } from './i18n';
import { registerServiceWorker, useOfflineStore } from './ui/offline';
import { applyTheme, readTheme } from './ui/theme-store';
import './index.css';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Không tìm thấy phần tử #root');

document.documentElement.lang = initialLanguage();
// public/theme-init.js đã đặt data-theme trước khi vẽ; gọi lại để đồng bộ màu thanh trình duyệt (theme-color).
applyTheme(readTheme());
const db = new LupDatabase();
const repositories: Repositories = {
  projects: createDexieProjectRepository(db),
  dataset: createDexieDatasetRepository(db),
  experiments: createDexieExperimentRepository(db),
  tables: createDexieTableRepository(db),
  audio: createDexieAudioRepository(db),
  poses: createDexiePoseRepository(db),
  projectFiles: createDexieProjectFileRepository(db),
  modelCards: createDexieModelCardRepository(db),
  assignments: createDexieAssignmentRepository(db),
  submissions: createDexieSubmissionRepository(db),
  notebook: createDexieNotebookRepository(db),
  trials: createDexieTrialRepository(db),
  lectureVoices: createDexieLectureVoiceRepository(db),
};

// Chạy ngoại tuyến chỉ bật ở bản build (bản dev của Vite thay đổi mã liên tục).
if (import.meta.env.PROD) {
  void registerServiceWorker(navigator.serviceWorker, `${import.meta.env.BASE_URL}sw.js`, useOfflineStore.getState().setStatus);
}

// URL thật (/bai-hoc/…) để máy tìm kiếm thấy từng trang. GitHub Pages không có rewrite: đường dẫn không có tệp
// sẵn được phục vụ bằng 404.html (bản sao index.html, xem build/spa-fallback.ts) rồi app tự mở đúng trang.
const basename = import.meta.env.BASE_URL.replace(/\/$/, '');
// Link cũ dạng #/… (đã chia sẻ, in trong video, mã QR) → đổi sang đường dẫn mới trước khi vẽ trang.
const legacyPath = legacyHashToPath(window.location.hash, window.location.search);
if (legacyPath !== null) window.history.replaceState(null, '', basename + legacyPath);

createRoot(rootElement).render(
  <StrictMode>
    <RepositoriesProvider repositories={repositories}>
      <BrowserRouter basename={basename}>
        <AppRoutes />
      </BrowserRouter>
    </RepositoriesProvider>
  </StrictMode>,
);
