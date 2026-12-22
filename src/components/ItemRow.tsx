import { STATUS_LABELS } from '../models/item';
import { useI18n } from '../i18n';
import type { Item } from '../models/item';
import type { ComponentProps } from 'react';
import ItemTypeIcon from './ItemTypeIcon';
import PriorityMark from './PriorityMark';

export default function ItemRow({
  item,
  openItem,
  accent,
  listItemProps,
  buttonProps,
}: {
  item: Item;
  openItem: (id: number) => void;
  accent?: boolean;
  listItemProps?: Omit<ComponentProps<'li'>, 'children'>;
  buttonProps?: Omit<ComponentProps<'button'>, 'children' | 'type' | 'onClick'>;
}) {
  const { t } = useI18n();
  const { className: listItemClassName, ...restListItemProps } = listItemProps ?? {};
  const { className: buttonClassName, ...restButtonProps } = buttonProps ?? {};

  return (
    <li className={listItemClassName} {...restListItemProps}>
      <button
        type="button"
        onClick={() => openItem(item.id)}
        className={`flex min-h-11 w-full items-center gap-2 rounded-sm bg-canvas px-3 py-2 text-left transition ${accent ? 'border-2 border-border hover:border-focus' : 'hover:bg-surface-low'} ${buttonClassName ?? ''}`}
        {...restButtonProps}
      >
        <ItemTypeIcon
          type={item.type}
          className="size-4 shrink-0"
          style={{ color: item.color ?? undefined }}
        />
        <span className="min-w-0 flex-1 truncate">{item.title}</span>
        <span className="shrink-0 text-caption text-muted">
          {t(STATUS_LABELS[item.status])}
        </span>
        {item.priority && (
          <span
            className="inline-flex items-center h-[1.5rem]"
            aria-label={`${t('Priority')}: ${t(item.priority)}`}
            title={`${t('Priority')}: ${t(item.priority)}`}
          >
            <PriorityMark priority={item.priority} />
          </span>
        )}
      </button>
    </li>
  );
}
