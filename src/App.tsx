import { useItemStore } from './stores/item';
import TopBar from './layout/TopBar';
import WindowBar from './layout/WindowBar';
import Sidebar from './layout/SideBar';
import WorkBoard from './components/WorkBoard';
import ItemPanel from './components/ItemPanel';

function App() {
  const panelOpen = useItemStore((state) => state.panel !== null);

  return (
    <div className="app-frame">
      <WindowBar />

      <div className="app-shell">
        <Sidebar />

        <main className="main-area">
          <TopBar />

          <WorkBoard />
        </main>

        {panelOpen && <ItemPanel />}
      </div>
    </div>
  );
}

export default App;
