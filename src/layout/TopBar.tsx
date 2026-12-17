import { ChevronIcon } from '../assets/Icons';
import { useI18n } from '../i18n';

export default function TopBar() {
  const { t } = useI18n();
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-surface-low px-8 max-[56.25rem]:px-5 max-[40.625rem]:h-12 max-[40.625rem]:px-4">
      <div className="flex items-center gap-2 text-sm text-muted [&_svg]:size-4">
        <span>{t('Workspace')}</span>
        <ChevronIcon />
          <strong className="font-semibold text-font">{t('Board')}</strong>
      </div>
      <div className="flex items-center gap-4 max-[40.625rem]:hidden">
        <span className="flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs text-muted">
          <span className="inline-block size-2 rounded-full bg-success" />
          {t('Local')}
        </span>
      </div>
    </header>
  );
}
