import { CalendarIcon } from '../assets/Icons';
import { formatDate, formatRelative } from '../utils/formatters';
import type { Item } from '../models/item';
import { useI18n } from '../i18n';

export default function ItemCard({ item, draggedId, setDraggedId, openItem }: {
  item: Item;
  draggedId: number | null;
  setDraggedId: (id: number | null) => void;
  openItem: (id: number) => void;
}) {
  const { t, language } = useI18n();
  return (
    <article
      key={item.id}
      className={`rounded-lg border border-border bg-surface p-3 transition-opacity hover:border-focus ${draggedId === item.id ? 'opacity-50' : ''}`}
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
        <span className="font-medium text-font">{item.title}</span>
        <span className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="[&_svg]:size-4"><CalendarIcon /></span>
            {item.dueDate ? formatDate(item.dueDate, language) : t('No due date')}
          </span>
          <span>
            {t('Updated {time}', { time: formatRelative(item.updatedAt, language, t) })}
          </span>
        </span>
      </button>
    </article>
  );
}
