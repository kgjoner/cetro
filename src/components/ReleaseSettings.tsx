import { useI18n } from '../i18n';
import { useReleaseStore } from '../stores/releases';
import BaseButton from './base/BaseButton';
import ReleaseLink from './ReleaseLink';
import UpdateButton from './UpdateButton';

export default function ReleaseSettings() {
  const { t } = useI18n();
  const { currentVersion, available, checking, result, check, openError, updateError } = useReleaseStore();
  return (
    <section className="mb-8 max-w-[45rem]">
      <h2 className="font-semibold">{t('Updates')}</h2>
      <hr className="my-4 border-border" />
      <div className="rounded-lg border border-border bg-surface-low p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-semibold text-label">{t('Installed version')}</h3>
            <p className="mt-2 text-label text-muted">{currentVersion}</p>
          </div>
          <BaseButton type="button" variant="neutral" disabled={checking} onClick={() => void check()}>
            {t(checking ? 'Checking for updates…' : 'Check for updates')}
          </BaseButton>
        </div>
        <div aria-live="polite" className="mt-3 text-label text-muted">
          {result === 'current' && t('Cetro is up to date.')}
          {result === 'error' && t('Could not check for updates. Try again later.')}
        </div>
        {available && (
          <div className="mt-4 border-t border-border pt-4">
            <p className="font-semibold text-label">{t('Version {version} is available.', { version: available.version })}</p>
            {available.notes && <p className="mt-2 whitespace-pre-wrap break-words text-label text-muted">{available.notes}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <UpdateButton />
              <ReleaseLink release={available} />
            </div>
          </div>
        )}
        {openError && <p role="alert" className="mt-2 text-label text-muted">{t('Could not open the release page.')}</p>}
        {updateError && <p role="alert" className="mt-2 text-label text-muted">{t('Could not install the update. Try again or use the release page.')}</p>}
      </div>
    </section>
  );
}
