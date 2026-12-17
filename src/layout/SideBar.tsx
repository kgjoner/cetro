import { BrandIcon, BoardIcon, MoreIcon } from '../assets/Icons';
import { NavLink } from 'react-router-dom';
import './side-bar.css';
import { useI18n } from '../i18n';

export default function Sidebar() {
  const { t } = useI18n();
  return (
    <aside className="sidebar" aria-label={t('Main navigation')}>
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <BrandIcon className="h-10 w-10" />
        </span>
        <div>
          <div className="font-cetro text-2xl/[100%] uppercase first-letter:text-[1.1em] tracking-tight ">Cetro</div>
          <div className="text-xs text-muted">{t('Rule your life')}</div>
        </div>
      </div>
      <div className="workspace-label">{t('PERSONAL WORKSPACE')}</div>
      <nav className="primary-nav">
        <NavLink to="/board" end className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}>
          <BoardIcon /> <span>{t('Work board')}</span>
        </NavLink>
        <NavLink to="/completed" className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}>
          <span aria-hidden="true">✓</span> <span>{t('Completed items')}</span>
        </NavLink>
        <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? 'nav-item-active' : ''}`}>
          <span aria-hidden="true">⚙</span> <span>{t('Settings')}</span>
        </NavLink>
      </nav>
      <div className="sidebar-bottom">
        <div className="local-status">
          <span className="local-dot" />
          {t('Stored on this device')}
        </div>
        <div className="profile-row">
          <span className="avatar">E</span>
          <span>{t('Personal')}</span>
          <MoreIcon />
        </div>
      </div>
    </aside>
  );
}
