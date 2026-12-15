import { ITEM_TYPES, type ItemType } from '../models/item';
import { ChevronDownIcon } from '../assets/Icons';
import { useItemStore } from '../stores/item';

export default function WorkBoardToolBar({ itemsCount }: { itemsCount: number }) {
  const activeType = useItemStore((state) => state.activeType);
  const setActiveType = useItemStore((state) => state.setActiveType);

  return (
    <div className="board-toolbar">
      <label className="level-picker">
        <span>Level</span>
        <span className="select-wrap">
          <select
            value={activeType}
            onChange={(event) => setActiveType(event.target.value as ItemType)}
            aria-label="Choose item level"
          >
            {ITEM_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
          <ChevronDownIcon />
        </span>
      </label>

      <span className="item-count">
        {itemsCount} {itemsCount === 1 ? 'item' : 'items'}
      </span>
    </div>
  );
}
