import { useItemStore } from './stores/item';
import TopBar from './layout/TopBar';
import WindowBar from './layout/WindowBar';
import Sidebar from './layout/SideBar';
import WorkBoard from './components/WorkBoard';
import ItemPanel from './components/ItemPanel';
import { Navigate, Route, Routes } from 'react-router-dom';
import ArchivePage from './pages/ArchivePage';
import SettingsPage from './pages/SettingsPage';
import { useEffect } from 'react';
import { useStorageStore } from './stores/storage';
import { useReleaseStore } from './stores/releases';
import ReleaseNotice from './components/ReleaseNotice';
import ToastViewport from './components/ToastViewport';

function App() {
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
      <WindowBar />

      <div className="flex min-h-0 flex-1">
        <Sidebar />

        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          <TopBar />
          <ReleaseNotice />

          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-auto" data-main-content>
          <Routes>
            <Route path="/board" element={<WorkBoard />} />
            <Route path="/archive" element={<ArchivePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/board" replace />} />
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
