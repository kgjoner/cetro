import { PAGE_PATHS } from '../constants/pages';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStorageStore } from '../stores/storage';
import { useI18n } from '../i18n';
import { DatabaseIcon } from '../assets/Icons';

export default function StorageIndicator() {
  const { t } = useI18n();
  const info = useStorageStore((state) => state.info);
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  if (!info) return null;
  const folder =
    info.dataDir
      .split(/[/\\]+/)
      .filter(Boolean)
      .pop() || info.dataDir;
  const status = !info.backupDir
    ? 'none'
    : info.backupError
      ? 'failed'
      : !info.lastBackup || Date.now() / 1000 - info.lastBackup > 90000
        ? 'pending'
        : 'healthy';
  const label =
    status === 'none'
      ? t('No backup set')
      : status === 'failed'
        ? t('Backup failed')
        : status === 'pending'
          ? t('Backup pending')
          : t('Backed up');
  const tone =
    status === 'failed'
      ? 'text-danger'
      : status === 'healthy'
        ? 'text-success'
        : status === 'pending'
          ? 'text-muted'
          : 'text-muted';
  const time = info.lastBackup
    ? new Date(info.lastBackup * 1000).toLocaleString()
    : null;

  return (
    <div ref={container} className="relative min-w-0">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls="storage-details"
        onClick={() => setOpen(!open)}
        className="flex max-w-[min(24rem,45vw)] items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-caption hover:bg-surface-low"
      >
        <span className="inline-block size-2 shrink-0 rounded-full bg-muted" />
        <span className="min-w-0 truncate text-font" title={info.dataDir}>
          {folder}
        </span>
        <span aria-hidden="true" className="text-muted">
          ·
        </span>
        <span className={`shrink-0 ${tone}`}>
          {status === 'healthy' && <span aria-hidden="true">✓ </span>}
          {status === 'failed' && <span aria-hidden="true">⚠ </span>}
          {label}
        </span>
      </button>
      {open && (
        <div
          id="storage-details"
          className="absolute right-0 top-full z-40 mt-2 w-[min(24rem,75vw)] space-y-4 rounded-lg border border-border bg-surface p-5 text-label shadow-lg"
        >
          <div className="flex items-center gap-2">
            <span className="size-4 shrink-0">
              <DatabaseIcon />
            </span>
            <h2 className="font-semibold">{t('Storage details')}</h2>
          </div>
          <div>
            <h3 className="text-caption text-muted">{t('Data folder')}</h3>
            <p className="break-all">{info.dataDir}</p>
          </div>
          <div>
            <h3 className="text-caption text-muted">{t('Backup folder')}</h3>
            <p className="break-all">{info.backupDir || t('No backup set')}</p>
          </div>
          <div>
            <h3 className="text-caption text-muted">{t('Last backup')}</h3>
            <p>{time || t('No backup yet')}</p>
            <p className={tone}>{label}</p>
            {info.backupError && (
              <p className="mt-1 break-all text-danger">{info.backupError}</p>
            )}
          </div>
          <Link
            to={`${PAGE_PATHS.settings}?section=data`}
            onClick={() => setOpen(false)}
            className="text-focus underline"
          >
            {t('Manage storage')}
          </Link>
        </div>
      )}
    </div>
  );
}
