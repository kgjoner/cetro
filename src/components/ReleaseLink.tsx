import { isTauri } from '@tauri-apps/api/core';
import type { MouseEvent } from 'react';
import { useI18n } from '../i18n';
import { useReleaseStore, type AvailableRelease } from '../stores/releases';

export default function ReleaseLink({ release }: { release: AvailableRelease }) {
  const { t } = useI18n();
  const open = useReleaseStore((state) => state.open);
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (isTauri() || '__TAURI_INTERNALS__' in window) {
      event.preventDefault();
      void open(release.version);
    }
  }
  return (
    <a href={release.url} target="_blank" rel="noreferrer" onClick={handleClick}
      className="inline-flex min-h-10 items-center justify-center rounded-md border border-border bg-surface px-3 text-label text-font hover:bg-surface-low">
      {t('View release')}
    </a>
  );
}
