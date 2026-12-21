import { STATUS_LABELS } from '../models/item';
import { useI18n } from '../i18n';
import type { Item } from '../models/item';
import ItemTypeIcon from './ItemTypeIcon';
import PriorityMark from './PriorityMark';

export default function ItemRow({
  item,
  openItem,
  accent,
}: {
  item: Item;
  openItem: (id: number) => void;
  accent?: boolean;
}) {
  const { t } = useI18n();

  return (
    <li>
      <button
        type="button"
        onClick={() => openItem(item.id)}
        className={`flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left bg-canvas transition rounded-sm ${accent ? 'border-border border-2 hover:border-focus' : 'hover:bg-surface-low'}`}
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
