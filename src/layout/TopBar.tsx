import { ChevronIcon } from '../assets/Icons';
import { useI18n } from '../i18n';
import StorageIndicator from './StorageIndicator';

export default function TopBar() {
  const { t } = useI18n();
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-surface-low px-8 max-[56.25rem]:px-5 max-[40.625rem]:h-12 max-[40.625rem]:px-4">
      <div className="flex items-center gap-2 text-label text-muted [&_svg]:size-4">
        <span>{t('Workspace')}</span>
        <ChevronIcon />
        <strong className="text-font">{t('Board')}</strong>
      </div>
      <StorageIndicator />
    </header>
  );
}
