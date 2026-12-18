import { useItemStore } from './stores/item';
import TopBar from './layout/TopBar';
import WindowBar from './layout/WindowBar';
import Sidebar from './layout/SideBar';
import WorkBoard from './components/WorkBoard';
import ItemPanel from './components/ItemPanel';
import { Navigate, Route, Routes } from 'react-router-dom';
import CompletedPage from './pages/CompletedPage';
import SettingsPage from './pages/SettingsPage';
import { useEffect } from 'react';
import { useStorageStore } from './stores/storage';

function App() {
  const panelOpen = useItemStore((state) => state.panel !== null);
  const loadRetentionPeriod = useItemStore((state) => state.loadRetentionPeriod);
  const refreshStorage = useStorageStore((state) => state.refresh);
  useEffect(() => { void loadRetentionPeriod(); }, [loadRetentionPeriod]);
  useEffect(() => {
    void refreshStorage();
    const timer = window.setInterval(() => void refreshStorage(), 30_000);
    return () => window.clearInterval(timer);
  }, [refreshStorage]);

  return (
    <div className="flex h-screen min-h-0 flex-col">
      <WindowBar />

      <div className="flex min-h-0 flex-1">
        <Sidebar />

        <main className="flex min-w-0 flex-1 flex-col">
          <TopBar />

          <Routes>
            <Route path="/board" element={<WorkBoard />} />
            <Route path="/completed" element={<CompletedPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/board" replace />} />
          </Routes>
        </main>

        {panelOpen && <ItemPanel />}
      </div>
    </div>
  );
}

export default App;
