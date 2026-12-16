import { useEffect } from 'react';
import { useItemStore } from '../stores/item';
import './secondary-pages.css';
import PageHeading from '../components/base/PageHeading';
import SelectField from '../components/base/SelectField';

const periods = [
  ['day', '1 day'],
  ['week', '1 week'],
  ['twoWeeks', '2 weeks'],
  ['month', '1 month'],
  ['quarter', '1 quarter'],
];

export default function SettingsPage() {
  const period = useItemStore((state) => state.retentionPeriod);
  const load = useItemStore((state) => state.loadRetentionPeriod);
  const save = useItemStore((state) => state.setRetentionPeriod);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <div className="secondary-page">
      <PageHeading title="Settings" description="Adjust how your work board behaves." />
      <section className="setting-card">
        <div>
          <h2>Keep done items on the work board</h2>
          <p>
            Done items are removed from the board after this period. You can
            still find them in Completed items.
          </p>
        </div>
        <SelectField label="Keep for" labelClassName="filter-field" aria-label="Keep done items on the work board for" value={period} onChange={(event) => void save(event.target.value)}>
            {periods.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
        </SelectField>
      </section>
    </div>
  );
}
