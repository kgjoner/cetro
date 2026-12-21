import { isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { MinimizeIcon, RestoreIcon, MaximizeIcon, CloseIcon } from '../assets/Icons';
import { monitorFromPoint } from '@tauri-apps/api/window';
import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';

export default function WindowBar({ title }: { title: string }) {
  const { t } = useI18n();
  const [isMaximized, setIsMaximized] = useState(true);

  useEffect(() => {
    if (!isTauri()) return;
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

  if (!isTauri()) return null;

  return (
    <header
      className="flex h-9 shrink-0 select-none items-center justify-end border-b border-[#d4d0cd] bg-[#e9e5e2]"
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
      <span className="flex-1 pl-3 text-center text-label text-[#333a38]">{title}</span>

      <div className="flex h-full">
        <button
          type="button"
          className="grid h-full w-12 place-items-center bg-transparent text-[#3c4441] hover:bg-[#d8d4d1] [&_svg]:size-4"
          aria-label={t('Minimize window')}
          title={t('Minimize')}
          onClick={() => void getCurrentWindow().minimize()}
        >
          <MinimizeIcon />
        </button>
        <button
          type="button"
          className="grid h-full w-12 place-items-center bg-transparent text-[#3c4441] hover:bg-[#d8d4d1] [&_svg]:size-4"
          aria-label={t(isMaximized ? 'Restore window' : 'Maximize window')}
          title={t(isMaximized ? 'Restore' : 'Maximize')}
          onClick={() => void getCurrentWindow().toggleMaximize()}
        >
          {isMaximized ? <RestoreIcon /> : <MaximizeIcon />}
        </button>
        <button
          type="button"
          className="grid h-full w-12 place-items-center bg-transparent text-[#3c4441] hover:bg-[#c42b1c] hover:text-white [&_svg]:size-4"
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
