import { ChevronIcon } from '../assets/Icons';
import './top-bar.css';

export default function TopBar() {
  return (
    <header className="topbar">
      <div className="breadcrumb">
        <span>Workspace</span>
        <ChevronIcon />
        <strong>Board</strong>
      </div>
      <div className="topbar-right">
        <span className="local-pill">
          <span className="local-dot" />
          Local
        </span>
      </div>
    </header>
  );
}
