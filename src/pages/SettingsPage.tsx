import { useEffect } from 'react';
import { useItemStore } from '../stores/item';
import './secondary-pages.css';
import PageHeading from '../components/base/PageHeading';
import SelectField from '../components/base/SelectField';
import { languageNames, type LanguagePreference, useI18n } from '../i18n';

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
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <div className="secondary-page">
      <PageHeading title={t('Settings')} description={t('Adjust how your work board behaves.')} />
      <div className="flex flex-col gap-4">
        <section className="setting-card">
          <div>
            <h2>{t('Language')}</h2>
            <p>{t('Choose the language used throughout Cetro.')}</p>
          </div>
          <SelectField label={t('Language')} labelClassName="filter-field" aria-label={t('Language')} value={preference} onChange={(event) => setPreference(event.target.value as LanguagePreference)}>
            {(Object.keys(languageNames) as LanguagePreference[]).map((language) => <option key={language} value={language}>{t(languageNames[language])}</option>)}
          </SelectField>
        </section>
        <section className="setting-card">
          <div>
            <h2>{t('Keep done items on the work board')}</h2>
            <p>
              {t('Done items are removed from the board after this period. You can still find them in Completed items.')}
            </p>
          </div>
          <SelectField label={t('Keep for')} labelClassName="filter-field" aria-label={t('Keep done items on the work board for')} value={period} onChange={(event) => void save(event.target.value)}>
              {periods.map(([value, label]) => (
                <option key={value} value={value}>
                  {t(label)}
                </option>
              ))}
          </SelectField>
        </section>
      </div>
    </div>
  );
}
