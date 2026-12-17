import { useI18n } from '../../i18n';

type ModeToggleProps<T extends string> = {
  modes: { label: string; value: T }[];
  selectedMode: T;
  selectMode: (mode: T) => void;
};

export default function ModeToggle<T extends string>({
  modes,
  selectedMode,
  selectMode,
}: ModeToggleProps<T>) {
  const { t } = useI18n();
  return (
    <div className="inline-flex gap-0.5 rounded-md border border-border bg-surface-sunken p-0.5" role="group" aria-label={t('Description view')}>
      {modes.map((mode) => (
        <button
          key={mode.value}
          type="button"
          className={`min-h-7 rounded px-2 text-caption ${selectedMode === mode.value ? 'bg-surface-low text-font shadow-sm' : 'bg-transparent text-muted'}`}
          onClick={() => selectMode(mode.value)}
        >
          {t(mode.label)}
        </button>
      ))}
    </div>
  );
}
