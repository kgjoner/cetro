import { useItemStore } from './stores/item';
import TopBar from './layout/TopBar';
import WindowBar from './layout/WindowBar';
import Sidebar from './layout/SideBar';
import WorkBoard from './components/WorkBoard';
import ItemPanel from './components/ItemPanel';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useI18n } from './i18n';
import ArchivePage from './pages/ArchivePage';
import SettingsPage from './pages/SettingsPage';
import { useEffect } from 'react';
import { useStorageStore } from './stores/storage';
import { useReleaseStore } from './stores/releases';
import ReleaseNotice from './components/ReleaseNotice';
import ToastViewport from './components/ToastViewport';
import { PAGE_PATHS, PAGE_TITLES } from './constants/pages';

function App() {
  const { pathname } = useLocation();
  const { t } = useI18n();
  const page = (Object.keys(PAGE_PATHS) as Array<keyof typeof PAGE_PATHS>)
    .find((key) => PAGE_PATHS[key] === pathname.replace(/\/$/, '')) ?? 'board';
  const windowTitle = `${t(PAGE_TITLES[page])} · Cetro`;
  useEffect(() => {
    document.title = windowTitle;
  }, [windowTitle]);

  const panelOpen = useItemStore((state) => state.panel !== null);
  const loadRetentionPeriod = useItemStore((state) => state.loadRetentionPeriod);
  const refreshStorage = useStorageStore((state) => state.refresh);
  const checkRelease = useReleaseStore((state) => state.check);
  useEffect(() => {
    void checkRelease();
    const timer = window.setInterval(() => void checkRelease(), 6 * 60 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [checkRelease]);
  useEffect(() => { void loadRetentionPeriod(); }, [loadRetentionPeriod]);
  useEffect(() => {
    void refreshStorage();
    const timer = window.setInterval(() => void refreshStorage(), 30_000);
    return () => window.clearInterval(timer);
  }, [refreshStorage]);

  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden">
      <WindowBar title={windowTitle} />

      <div className="flex min-h-0 flex-1">
        <Sidebar />

        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          <TopBar />
          <ReleaseNotice />

          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-auto" data-main-content>
          <Routes>
            <Route path={PAGE_PATHS.board} element={<WorkBoard />} />
            <Route path={PAGE_PATHS.archive} element={<ArchivePage />} />
            <Route path={PAGE_PATHS.settings} element={<SettingsPage />} />
            <Route path="*" element={<Navigate to={PAGE_PATHS.board} replace />} />
          </Routes>
          </div>
        </main>

        {panelOpen && <ItemPanel />}
        <ToastViewport panelOpen={panelOpen} />
      </div>
    </div>
  );
}

export default App;
