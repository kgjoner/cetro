import { isTauri } from '@tauri-apps/api/core';
import { useI18n } from '../i18n';
import { useReleaseStore } from '../stores/releases';
import BaseButton from './base/BaseButton';

function isDesktop() {
  return isTauri() || '__TAURI_INTERNALS__' in window;
}

export default function UpdateButton() {
  const { t } = useI18n();
  const phase = useReleaseStore((state) => state.updatePhase);
  const progress = useReleaseStore((state) => state.downloadProgress);
  const install = useReleaseStore((state) => state.install);
  if (!isDesktop()) return null;

  const busy = phase === 'preparing' || phase === 'downloading' || phase === 'installing';
  const label = phase === 'preparing'
    ? t('Preparing update…')
    : phase === 'downloading'
      ? progress === null
        ? t('Downloading update…')
        : t('Downloading update… {progress}%', { progress: Math.round(progress) })
      : phase === 'installing'
        ? t('Installing update…')
        : t('Update now');

  return (
    <BaseButton type="button" variant="secondary" disabled={busy} aria-busy={busy}
      aria-live="polite" onClick={() => void install()}>
      {label}
    </BaseButton>
  );
}
