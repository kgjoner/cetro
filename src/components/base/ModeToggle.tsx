import './mode-toggle.css';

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
  return (
    <div className="mode-toggle" role="group" aria-label="Description view">
      {modes.map((mode) => (
        <button
          key={mode.value}
          type="button"
          className={selectedMode === mode.value ? 'mode-active' : ''}
          onClick={() => selectMode(mode.value)}
        >
          {mode.label}
        </button>
      ))}
    </div>
  );
}
