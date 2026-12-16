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

function App() {
  const panelOpen = useItemStore((state) => state.panel !== null);
  const loadRetentionPeriod = useItemStore((state) => state.loadRetentionPeriod);
  useEffect(() => { void loadRetentionPeriod(); }, [loadRetentionPeriod]);

  return (
    <div className="app-frame">
      <WindowBar />

      <div className="app-shell">
        <Sidebar />

        <main className="main-area">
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
