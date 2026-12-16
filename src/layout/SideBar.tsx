import { BrandIcon, BoardIcon, MoreIcon } from '../assets/Icons';
import { NavLink } from 'react-router-dom';
import './side-bar.css';

export default function Sidebar() {
  return (
    <aside className="sidebar" aria-label="Main navigation">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <BrandIcon className="h-10 w-10" />
        </span>
        <div>
          <div className="font-cetro text-2xl/[100%] first-letter:text-[1.1em] tracking-tight ">CETRO</div>
          <div className="text-xs text-muted">Rule your life</div>
        </div>
      </div>
      <div className="workspace-label">PERSONAL WORKSPACE</div>
      <nav className="primary-nav">
        <NavLink to="/board" end className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}>
          <BoardIcon /> <span>Work board</span>
        </NavLink>
        <NavLink to="/completed" className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}>
          <span aria-hidden="true">✓</span> <span>Completed items</span>
        </NavLink>
        <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}>
          <span aria-hidden="true">⚙</span> <span>Settings</span>
        </NavLink>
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
