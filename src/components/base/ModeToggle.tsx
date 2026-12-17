import './mode-toggle.css';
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
    <div className="mode-toggle" role="group" aria-label={t('Description view')}>
      {modes.map((mode) => (
        <button
          key={mode.value}
          type="button"
          className={selectedMode === mode.value ? 'mode-active' : ''}
          onClick={() => selectMode(mode.value)}
        >
          {t(mode.label)}
        </button>
      ))}
    </div>
  );
}
