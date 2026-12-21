import { useI18n } from '../i18n';
import { useReleaseStore } from '../stores/releases';
import { useState } from 'react';
import ReleaseLink from './ReleaseLink';
import UpdateButton from './UpdateButton';

export default function ReleaseNotice() {
  const { t } = useI18n();
  const release = useReleaseStore((state) => state.available);
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);
  const openError = useReleaseStore((state) => state.openError);
  const updateError = useReleaseStore((state) => state.updateError);
  if (!release || release.version === dismissedVersion) return null;

  return (
    <aside aria-label={t('Available update')} className="border-b border-border bg-surface-low px-8 py-3 max-[56.25rem]:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-label text-font" role="status">
          {t('Version {version} is available.', { version: release.version })}
        </p>
        <div className="flex items-center gap-2">
          <UpdateButton />
          <ReleaseLink release={release} />
          <button type="button" className="rounded-md px-3 py-2 text-label text-muted hover:bg-surface"
            onClick={() => setDismissedVersion(release.version)}>
            {t('Dismiss')}
          </button>
        </div>
      </div>
      {openError && <p role="alert" className="mt-2 text-label text-muted">{t('Could not open the release page.')}</p>}
      {updateError && <p role="alert" className="mt-2 text-label text-muted">{t('Could not install the update. Try again or use the release page.')}</p>}
    </aside>
  );
}
