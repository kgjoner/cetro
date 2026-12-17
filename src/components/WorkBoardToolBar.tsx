import { ITEM_TYPES, type ItemType } from '../models/item';
import { useItemStore } from '../stores/item';
import SelectField from './base/SelectField';
import { useI18n } from '../i18n';

export default function WorkBoardToolBar({ itemsCount }: { itemsCount: number }) {
  const activeType = useItemStore((state) => state.activeType);
  const setActiveType = useItemStore((state) => state.setActiveType);
  const { t } = useI18n();

  return (
    <div className="board-toolbar">
      <SelectField
        label={t('Level')}
        labelClassName="level-picker"
        value={activeType}
        onChange={(event) => setActiveType(event.target.value as ItemType)}
        aria-label={t('Choose item level')}
      >
        {ITEM_TYPES.map((type) => <option key={type} value={type}>{t(type)}</option>)}
      </SelectField>

      <span className="item-count">
        {itemsCount} {t(itemsCount === 1 ? 'item' : 'items')}
      </span>
    </div>
  );
}
