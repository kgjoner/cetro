import { CalendarIcon, HistoryIcon } from '../assets/Icons';
import { formatDate, formatRelative } from '../utils/formatters';
import type { Item } from '../models/item';
import { useI18n } from '../i18n';
import PriorityMark from './PriorityMark';
import ItemTypeIcon from './ItemTypeIcon';

export default function ItemCard({
  item,
  draggedId,
  setDraggedId,
  openItem,
}: {
  item: Item;
  draggedId: number | null;
  setDraggedId: (id: number | null) => void;
  openItem: (id: number) => void;
}) {
  const { t, language } = useI18n();
  return (
    <article
      key={item.id}
      className={`rounded-lg border border-border border-l-4 bg-surface p-3 transition-opacity hover:border-focus ${draggedId === item.id ? 'opacity-50' : ''}`}
      style={item.color ? { borderLeftColor: item.color } : undefined}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', String(item.id));
        setDraggedId(item.id);
      }}
      onDragEnd={() => setDraggedId(null)}
    >
      <button
        type="button"
        className="flex w-full flex-col gap-3 bg-transparent text-left"
        onClick={() => openItem(item.id)}
      >
        <span className="flex items-start justify-between gap-2 text-font">
          <span className="flex min-w-0 items-start gap-2">
            <div className="shrink-0 h-[1.5rem] inline-flex items-center">
              <ItemTypeIcon
                type={item.type}
                className="size-4 shrink-0"
                style={{ color: item.color ?? undefined }}
              />
            </div>
            <span className="line-clamp-3 text-[1rem]/[1.4]">{item.title}</span>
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
        </span>
        <span className="flex flex-wrap items-center justify-between gap-2 text-caption text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="[&_svg]:size-4">
              <CalendarIcon />
            </span>
            {item.dueDate
              ? formatDate(item.dueDate, language)
              : t('No due date')}
          </span>
          <span className="inline-flex items-center gap-1.5" title={t('Last updated')}>
            <span className="[&_svg]:size-4">
              <HistoryIcon />
            </span>
            {formatRelative(item.updatedAt, language, t)}
          </span>
        </span>
      </button>
    </article>
  );
}
