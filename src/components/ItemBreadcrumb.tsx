import { useMemo } from 'react';
import { ChevronIcon } from '../assets/Icons';
import { useI18n } from '../i18n';
import type { ItemInput } from '../models/item';
import { useItemStore } from '../stores/item';
import ItemTypeIcon from './ItemTypeIcon';
import { effectiveColor, inheritedColor } from '../utils/item';

const MAX_PARENT_NAME_LENGTH = 24;

function shortTitle(title: string) {
  const characters = Array.from(title);
  return characters.length > MAX_PARENT_NAME_LENGTH
    ? characters.slice(0, MAX_PARENT_NAME_LENGTH).join('') + '…'
    : title;
}

export default function ItemBreadcrumb({
  input,
  itemId,
}: {
  input: ItemInput;
  itemId?: number;
}) {
  const { t } = useI18n();
  const allItems = useItemStore((state) => state.allItems);
  const itemDetails = useItemStore((state) =>
    itemId === undefined ? undefined : state.itemDetailsById[itemId],
  );
  const openItem = useItemStore((state) => state.openItem);
  const byId = useMemo(() => new Map(allItems.map((item) => [item.id, item])), [allItems]);
  const parents = useMemo(() => {
    if (itemDetails?.hierarchy) return itemDetails.hierarchy;
    const visited = new Set<number>(itemId === undefined ? [] : [itemId]);
    const ancestors = [];
    let id = input.parentId;
    while (id !== null && !visited.has(id)) {
      visited.add(id);
      const parent = byId.get(id);
      if (!parent) break;
      ancestors.push(parent);
      id = parent.parentId;
    }
    return ancestors.reverse();
  }, [byId, input.parentId, itemId, itemDetails]);

  return (
    <nav aria-label={t('Item breadcrumb')} className="mb-4 text-caption text-muted">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        {parents.map((parent) => (
          <li key={parent.id} className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              title={parent.title}
              aria-label={parent.title}
              onClick={() => openItem(parent.id)}
              className="flex min-w-0 items-center gap-1 rounded hover:text-action focus-visible:outline-2 focus-visible:outline-action"
            >
              <ItemTypeIcon
                type={parent.type}
                className="size-4 shrink-0"
                style={{
                  color:
                    parent.color ??
                    parent.inheritedColor ??
                    effectiveColor(parent, byId) ??
                    undefined,
                }}
              />
              <span className="truncate">{shortTitle(parent.title)}</span>
            </button>
            <span aria-hidden="true" className="flex shrink-0 [&_svg]:size-3">
              <ChevronIcon />
            </span>
          </li>
        ))}
        <li aria-current="page" className="flex items-center gap-1">
          <ItemTypeIcon
            type={input.type}
            className="size-4 shrink-0"
            style={{
              color:
                input.color ??
                itemDetails?.inheritedColor ??
                inheritedColor(input, byId) ??
                undefined,
            }}
          />
          {t(input.type)}
        </li>
      </ol>
    </nav>
  );
}
