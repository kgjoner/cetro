import { useEffect, useMemo, useState } from 'react';
import { useItemStore } from '../stores/item';
import PageHeading from '../components/base/PageHeading';
import SelectField from '../components/base/SelectField';
import CompletedItemsList from './CompletedItemsList';
import './secondary-pages.css';
import { useI18n } from '../i18n';

export default function CompletedPage() {
  const { t } = useI18n();
  const items = useItemStore((state) => state.completedItems);
  const loading = useItemStore((state) => state.loading);
  const loadCompletedItems = useItemStore((state) => state.loadCompletedItems);
  const openItem = useItemStore((state) => state.openItem);
  const [query, setQuery] = useState('');
  const [type, setType] = useState('All types');
  useEffect(() => {
    void loadCompletedItems();
  }, [loadCompletedItems]);

  const filtered = useMemo(
    () =>
      items
        .filter((item) => type === 'All types' || item.type === type)
        .filter((item) =>
          item.title
            .toLocaleLowerCase()
            .includes(query.trim().toLocaleLowerCase()),
        )
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)),
    [items, query, type],
  );
  const done = filtered.filter((item) => item.status === 'Done');
  const canceled = filtered.filter((item) => item.status === 'Canceled');

  return (
    <div className="secondary-page">
      <PageHeading title={t('Completed items')} description={t('Review finished and canceled work.')} />
      <div className="completed-filters">
        <label className="search-field">
          {t('Search items')}
          <input
            aria-label={t('Search completed items')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('Search by title')}
          />
        </label>
        <SelectField label={t('Type')} labelClassName="filter-field" aria-label={t('Filter by type')} value={type} onChange={(event) => setType(event.target.value)}>
            <option value="All types">{t('All types')}</option>
            {['Goal', 'Area', 'Project', 'Initiative', 'Task'].map((value) => (
              <option key={value} value={value}>{t(value)}</option>
            ))}
        </SelectField>
      </div>
      {loading ? (
        <p className="page-empty">{t('Loading completed items…')}</p>
      ) : (
        <div className="completed-lists">
          <CompletedItemsList title="Done" items={done} openItem={openItem} />
          <CompletedItemsList title="Canceled" items={canceled} openItem={openItem} />
        </div>
      )}
    </div>
  );
}
