import { CalendarIcon } from '../assets/Icons';
import { formatDate, formatRelative } from '../utils/formatters';
import type { Item } from '../models/item';
import './item-card.css';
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
      className={`item-card ${draggedId === item.id ? 'is-dragging' : ''}`}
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
        className="item-card-content"
        onClick={() => openItem(item.id)}
      >
        <span className="card-title">{item.title}</span>
        <span className="card-meta">
          <span className="due-meta">
            <CalendarIcon />
            {item.dueDate ? formatDate(item.dueDate, language) : t('No due date')}
          </span>
          <span className="updated-meta">
            {t('Updated {time}', { time: formatRelative(item.updatedAt, language, t) })}
          </span>
        </span>
      </button>
    </article>
  );
}
