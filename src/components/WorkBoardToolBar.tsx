import { ITEM_TYPES, type ItemType } from '../models/item';
import { useItemStore } from '../stores/item';
import SelectField, { SelectOption } from './base/SelectField';
import { useI18n } from '../i18n';
import ItemTypeIcon from './ItemTypeIcon';
import ItemSearchSelect from './ItemSearchSelect';
import { useMemo } from 'react';
import { typeRank } from '../utils/item';
import { FilterIcon } from '../assets/Icons';

type Props = {
  itemsCount: number;
  parentId: number | null;
  onParentChange: (id: number | null) => void;
};

export default function WorkBoardToolBar({
  itemsCount,
  parentId,
  onParentChange,
}: Props) {
  const activeType = useItemStore((state) => state.activeType);
  const setActiveType = useItemStore((state) => state.setActiveType);
  const allItems = useItemStore((state) => state.allItems);
  const candidates = useMemo(() => {
    return allItems.filter(
      (candidate) => typeRank[candidate.type] < typeRank[activeType],
    );
  }, [allItems, activeType]);

  const { t } = useI18n();

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <SelectField
        label={t('Level')}
        labelClassName="flex-row items-center gap-3"
        value={activeType}
        onChange={(event) => setActiveType(event.target.value as ItemType)}
        aria-label={t('Choose item level')}
      >
        {ITEM_TYPES.map((type) => (
          <SelectOption key={type} value={type}>
            <ItemTypeIcon type={type} className="size-4" />
            {t(type)}
          </SelectOption>
        ))}
      </SelectField>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <div className="flex items-center gap-2">
          <span className="size-5">
            <FilterIcon />
          </span>
          <div className="w-56 max-w-full">
            <ItemSearchSelect
              items={candidates}
              selected={candidates.find((item) => item.id === parentId)}
              onSelect={onParentChange}
              label={t('Filter by parent')}
              placeholder={t('Filter by parent')}
            />
          </div>
        </div>
        <span className="text-label tabular-nums text-muted min-w-[3.5rem] text-right">
          {itemsCount} {t(itemsCount === 1 ? 'item' : 'items')}
        </span>
      </div>
    </div>
  );
}
