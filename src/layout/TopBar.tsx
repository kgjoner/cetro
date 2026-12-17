import { ChevronIcon } from '../assets/Icons';
import './top-bar.css';
import { useI18n } from '../i18n';

export default function TopBar() {
  const { t } = useI18n();
  return (
    <header className="topbar">
      <div className="breadcrumb">
        <span>{t('Workspace')}</span>
        <ChevronIcon />
        <strong>{t('Board')}</strong>
      </div>
      <div className="topbar-right">
        <span className="local-pill">
          <span className="local-dot" />
          {t('Local')}
        </span>
      </div>
    </header>
  );
}
