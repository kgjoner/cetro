import { ITEM_TYPES, type ItemType } from '../models/item';
import { useItemStore } from '../stores/item';
import SelectField, { SelectOption } from './base/SelectField';
import { useI18n } from '../i18n';
import ItemTypeIcon from './ItemTypeIcon';
import ItemSearchSelect from './ItemSearchSelect';
import { useMemo, useState } from 'react';
import { typeRank } from '../utils/item';
import { FilterIcon } from '../assets/Icons';
import BaseButton from './base/BaseButton';

type Props = {
  itemsCount: number;
  parentId: number | null;
  onParentChange: (id: number | null) => void;
  lean: boolean;
  onToggleLean: () => void;
};

export default function WorkBoardToolBar({
  itemsCount,
  parentId,
  onParentChange,
  lean,
  onToggleLean,
}: Props) {
  const activeType = useItemStore((state) => state.activeType);
  const setActiveType = useItemStore((state) => state.setActiveType);
  const allItems = useItemStore((state) => state.allItems);
  const [filterOpen, setFilterOpen] = useState(false);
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
        <BaseButton
          type="button"
          iconOnly
          aria-label={t('Lean cards')}
          title={t('Lean cards')}
          aria-pressed={lean}
          onClick={onToggleLean}
          className={lean ? 'bg-action-soft text-action' : ''}
        >
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <rect x="3" y="3" width="14" height="14" rx="2" />
            <path d={lean ? 'M6 7h8M6 10h5' : 'M6 7h8M6 10h8M6 13h5'} />
          </svg>
        </BaseButton>
        <div className="flex items-center gap-2">
          <BaseButton type="button" iconOnly aria-label={t('Filter by parent')}
            title={t('Filter by parent')} aria-expanded={filterOpen}
            onClick={() => {
              if (filterOpen) onParentChange(null);
              setFilterOpen(!filterOpen);
            }}>
            <FilterIcon />
          </BaseButton>
          <div inert={!filterOpen} className={`transition-[width] duration-200 ease-in-out motion-reduce:transition-none ${filterOpen ? 'w-56' : 'w-0 overflow-hidden'}`}>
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
