import { ITEM_TYPES, type ItemType } from '../models/item';
import { useItemStore } from '../stores/item';
import SelectField from './base/SelectField';

export default function WorkBoardToolBar({ itemsCount }: { itemsCount: number }) {
  const activeType = useItemStore((state) => state.activeType);
  const setActiveType = useItemStore((state) => state.setActiveType);

  return (
    <div className="board-toolbar">
      <SelectField
        label="Level"
        labelClassName="level-picker"
        value={activeType}
        onChange={(event) => setActiveType(event.target.value as ItemType)}
        aria-label="Choose item level"
      >
        {ITEM_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
      </SelectField>

      <span className="item-count">
        {itemsCount} {itemsCount === 1 ? 'item' : 'items'}
      </span>
    </div>
  );
}
