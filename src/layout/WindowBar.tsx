import { getCurrentWindow } from '@tauri-apps/api/window';
import { MinimizeIcon, RestoreIcon, MaximizeIcon, CloseIcon } from '../assets/Icons';
import { monitorFromPoint } from '@tauri-apps/api/window';
import { useEffect, useState } from 'react';
import './window-bar.css';
import { useI18n } from '../i18n';

export default function WindowBar() {
  const { t } = useI18n();
  const [isMaximized, setIsMaximized] = useState(true);

  useEffect(() => {
    const appWindow = getCurrentWindow();

    let active = true;
    let monitorTimer: ReturnType<typeof setTimeout>;
    const unlisteners: Array<() => void> = [];

    const syncWindow = async () => {
      const [maximized, position, size] = await Promise.all([
        appWindow.isMaximized(),
        appWindow.outerPosition(),
        appWindow.outerSize(),
      ]);
      const monitor = await monitorFromPoint(
        position.x + size.width / 2,
        position.y + size.height / 2,
      );
      if (!active) return;
      setIsMaximized(maximized);
      const logicalWidth = monitor
        ? monitor.size.width / monitor.scaleFactor
        : window.innerWidth;
      document.documentElement.style.zoom = logicalWidth >= 2000 ? '1.22' : '1';
    };

    const watch = (registration: Promise<() => void>) =>
      void registration.then((dispose) => {
        if (active) unlisteners.push(dispose);
        else dispose();
      });

    void syncWindow();

    watch(
      appWindow.onMoved(() => {
        clearTimeout(monitorTimer);
        monitorTimer = setTimeout(() => void syncWindow(), 120);
      }),
    );
    watch(appWindow.onResized(() => void syncWindow()));
    watch(appWindow.onScaleChanged(() => void syncWindow()));

    return () => {
      active = false;
      clearTimeout(monitorTimer);
      unlisteners.forEach((dispose) => dispose());
    };
  }, []);

  return (
    <header
      className="window-bar"
      onMouseDown={(event) => {
        if (
          event.button === 0 &&
          !(event.target as HTMLElement).closest('button')
        )
          void getCurrentWindow().startDragging();
      }}
      onDoubleClick={(event) => {
        if (!(event.target as HTMLElement).closest('button'))
          void getCurrentWindow().toggleMaximize();
      }}
    >
      <span className="window-title">Cetro — {t('Work board')}</span>

      <div className="window-controls">
        <button
          type="button"
          className="window-control"
          aria-label={t('Minimize window')}
          title={t('Minimize')}
          onClick={() => void getCurrentWindow().minimize()}
        >
          <MinimizeIcon />
        </button>
        <button
          type="button"
          className="window-control"
          aria-label={t(isMaximized ? 'Restore window' : 'Maximize window')}
          title={t(isMaximized ? 'Restore' : 'Maximize')}
          onClick={() => void getCurrentWindow().toggleMaximize()}
        >
          {isMaximized ? <RestoreIcon /> : <MaximizeIcon />}
        </button>
        <button
          type="button"
          className="window-control window-control-close"
          aria-label={t('Close window')}
          title={t('Close')}
          onClick={() => void getCurrentWindow().close()}
        >
          <CloseIcon />
        </button>
      </div>
    </header>
  );
}
