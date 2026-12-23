import { PAGE_TITLES } from '../constants/pages';
import { useEffect } from 'react';
import { useItemStore } from '../stores/item';
import PageHeading from '../components/base/PageHeading';
import SelectField from '../components/base/SelectField';
import { languageNames, type LanguagePreference, useI18n } from '../i18n';
import DataSettings from '../components/DataSettings';
import ReleaseSettings from '../components/ReleaseSettings';
import { useSearchParams } from 'react-router-dom';
import TagPicker from '../components/TagPicker';

const periods = [
  ['day', '1 day'],
  ['week', '1 week'],
  ['twoWeeks', '2 weeks'],
  ['month', '1 month'],
  ['quarter', '1 quarter'],
];

export default function SettingsPage() {
  const { t, preference, setPreference } = useI18n();
  const period = useItemStore((state) => state.retentionPeriod);
  const load = useItemStore((state) => state.loadRetentionPeriod);
  const save = useItemStore((state) => state.setRetentionPeriod);
  const [params] = useSearchParams();
  useEffect(() => {
    if (params.get('section') === 'data')
      document.getElementById('data')?.scrollIntoView({ block: 'nearest' });
  }, [params]);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <div className="flex min-w-0 flex-1 flex-col px-8 py-9 max-[56.25rem]:px-5 max-[40.625rem]:px-4">
      <PageHeading
        title={t(PAGE_TITLES.settings)}
        description={t('Adjust how your work board behaves.')}
      />

      <section className="mb-8 max-w-[45rem]">
        <h2 className="font-semibold">{t('General')}</h2>
        <hr className="my-4 border-border" />
        <div className="flex flex-col gap-4">
          <section className="flex max-w-[45rem] items-center justify-between gap-6 rounded-lg border border-border bg-surface-low p-5 max-[47.5rem]:flex-col max-[47.5rem]:items-stretch">
            <div className="h-full">
              <h3 className="font-semibold text-label">{t('Language')}</h3>
              <p className="mt-2 max-w-[27rem] text-label text-muted">
                {t('Choose the language used throughout Cetro.')}
              </p>
            </div>
            <SelectField
              label={t('Language')}
              aria-label={t('Language')}
              value={preference}
              onChange={(event) =>
                setPreference(event.target.value as LanguagePreference)
              }
            >
              {(Object.keys(languageNames) as LanguagePreference[]).map(
                (language) => (
                  <option key={language} value={language}>
                    {t(languageNames[language])}
                  </option>
                ),
              )}
            </SelectField>
          </section>
          <section className="flex max-w-[45rem] items-center justify-between gap-6 rounded-lg border border-border bg-surface-low p-5 max-[47.5rem]:flex-col max-[47.5rem]:items-stretch">
            <div>
              <h3 className="font-semibold text-label">
                {t('Keep done items on the work board')}
              </h3>
              <p className="mt-2 max-w-[27rem] text-label text-muted">
                {t(
                  'Done items are removed from the board after this period. You can still find them in Archive.',
                )}
              </p>
            </div>
            <SelectField
              label={t('Keep for')}
              aria-label={t('Keep done items on the work board for')}
              value={period}
              onChange={(event) => void save(event.target.value)}
            >
              {periods.map(([value, label]) => (
                <option key={value} value={value}>
                  {t(label)}
                </option>
              ))}
            </SelectField>
          </section>
        </div>
      </section>

      <section id="tags" className="mb-8 max-w-[45rem] scroll-mt-6">
        <h2 className="font-semibold">{t('Tags')}</h2>
        <p className="mt-1 text-label text-muted">
          {t('Shared labels for every level of work.')}
        </p>
        <hr className="my-4 border-border" />
        <TagPicker mode="settings" />
      </section>
      <DataSettings />
      <ReleaseSettings />
    </div>
  );
}
