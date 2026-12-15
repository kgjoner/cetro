import { BrandIcon, BoardIcon, MoreIcon } from '../assets/Icons';
import './side-bar.css';

export default function Sidebar() {
  return (
    <aside className="sidebar" aria-label="Main navigation">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <BrandIcon />
        </span>
        <span>Emperor</span>
      </div>
      <div className="workspace-label">PERSONAL WORKSPACE</div>
      <nav className="primary-nav">
        <button
          className="nav-item nav-item-active"
          type="button"
          aria-current="page"
        >
          <BoardIcon /> <span>Work board</span>
        </button>
      </nav>
      <div className="sidebar-bottom">
        <div className="local-status">
          <span className="local-dot" />
          Stored on this device
        </div>
        <div className="profile-row">
          <span className="avatar">E</span>
          <span>Personal</span>
          <MoreIcon />
        </div>
      </div>
    </aside>
  );
}
