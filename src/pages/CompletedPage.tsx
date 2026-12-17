import { useEffect, useMemo, useState } from 'react';
import { useItemStore } from '../stores/item';
import PageHeading from '../components/base/PageHeading';
import SelectField from '../components/base/SelectField';
import CompletedItemsList from './CompletedItemsList';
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
    <div className="flex min-w-0 flex-1 flex-col px-8 py-9 max-[56.25rem]:px-5 max-[40.625rem]:px-4">
      <PageHeading
        title={t('Completed items')}
        description={t('Review finished and canceled work.')}
      />
      <div className="mb-6 flex items-end gap-3 max-[40.625rem]:flex-col max-[40.625rem]:items-stretch">
        <label className="grid max-w-[25rem] flex-1 gap-2 text-sm text-muted max-[40.625rem]:max-w-none">
          {t('Search items')}
          <input
            className="h-9 rounded-md border border-border bg-surface-sunken px-3 text-font focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus"
            aria-label={t('Search completed items')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('Search by title')}
          />
        </label>
        <SelectField
          label={t('Type')}
          aria-label={t('Filter by type')}
          value={type}
          onChange={(event) => setType(event.target.value)}
        >
          <option value="All types">{t('All types')}</option>
          {['Goal', 'Area', 'Project', 'Initiative', 'Task'].map((value) => (
            <option key={value} value={value}>
              {t(value)}
            </option>
          ))}
        </SelectField>
      </div>
      {loading ? (
        <p className="m-0 p-5 text-center text-sm text-muted">
          {t('Loading completed items…')}
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-5 max-[47.5rem]:grid-cols-1">
          <CompletedItemsList title="Done" items={done} openItem={openItem} />
          <CompletedItemsList
            title="Canceled"
            items={canceled}
            openItem={openItem}
          />
        </div>
      )}
    </div>
  );
}
