import { ITEM_TYPES, type ItemType } from '../models/item';
import { useItemStore } from '../stores/item';
import SelectField from './base/SelectField';
import { useI18n } from '../i18n';

export default function WorkBoardToolBar({ itemsCount }: { itemsCount: number }) {
  const activeType = useItemStore((state) => state.activeType);
  const setActiveType = useItemStore((state) => state.setActiveType);
  const { t } = useI18n();

  return (
    <div className="mb-4 flex items-center justify-between">
      <SelectField
        label={t('Level')}
        labelClassName="flex-row items-center gap-3"
        value={activeType}
        onChange={(event) => setActiveType(event.target.value as ItemType)}
        aria-label={t('Choose item level')}
      >
        {ITEM_TYPES.map((type) => <option key={type} value={type}>{t(type)}</option>)}
      </SelectField>

      <span className="text-label tabular-nums text-muted">
        {itemsCount} {t(itemsCount === 1 ? 'item' : 'items')}
      </span>
    </div>
  );
}
