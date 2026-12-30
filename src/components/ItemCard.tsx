import { CalendarIcon, HistoryIcon } from '../assets/Icons';
import { formatDate, formatRelative } from '../utils/formatters';
import type { BoardParent, Item } from '../models/item';
import { useI18n } from '../i18n';
import PriorityMark from './PriorityMark';
import ItemTypeIcon from './ItemTypeIcon';
import { ITEM_TYPES } from '../models/item';
import { childProgress } from '../utils/item';
import TagPill from './TagPill';

export default function ItemCard({
  item,
  draggedId,
  setDraggedId,
  openItem,
  parent,
  childrenItems = [],
  color = item.color,
  lean = false,
}: {
  item: Item;
  draggedId: number | null;
  setDraggedId: (id: number | null) => void;
  openItem: (id: number) => void;
  parent?: BoardParent;
  childrenItems?: Item[];
  color?: string | null;
  lean?: boolean;
}) {
  const { t, language } = useI18n();
  const progress = childProgress(childrenItems);
  return (
    <article
      key={item.id}
      className={`min-w-0 rounded-lg border border-border border-l-4 bg-canvas shadow-md p-3 transition-opacity hover:border-focus ${draggedId === item.id ? 'opacity-50' : ''}`}
      style={color ? { borderLeftColor: color } : undefined}
      draggable
      onDragStart={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        const dragImage = event.currentTarget.cloneNode(true) as HTMLElement;
        dragImage.classList.remove('opacity-50');
        dragImage.style.width = `${rect.width}px`;
        dragImage.style.height = `${rect.height}px`;
        dragImage.style.position = 'fixed';
        dragImage.style.left = '-10000px';
        dragImage.style.top = '-10000px';
        dragImage.style.margin = '0';
        dragImage.style.opacity = '1';
        dragImage.style.pointerEvents = 'none';
        dragImage.dataset.cetroDragImage = 'true';
        dragImage.removeAttribute('draggable');
        document.body.appendChild(dragImage);

        event.dataTransfer.setDragImage(
          dragImage,
          rect.width / 2,
          rect.height / 2,
        );

        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', String(item.id));
        setDraggedId(item.id);
      }}
      onDragEnd={() => {
        document
          .querySelectorAll('[data-cetro-drag-image]')
          .forEach((element) => element.remove());
        setDraggedId(null);
      }}
    >
      <button
        type="button"
        className="flex w-full min-w-0 flex-col gap-3 bg-transparent text-left"
        onClick={() => openItem(item.id)}
      >
        <span className="flex items-start justify-between gap-2 text-font">
          <span className="flex min-w-0 items-start gap-2">
            <div className="shrink-0 h-[1.5rem] inline-flex items-center">
              <ItemTypeIcon
                type={item.type}
                className="size-4 shrink-0"
                style={{ color: color ?? undefined }}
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
        {!lean && parent && (
          <span className="flex w-full min-w-0 items-center gap-1.5 text-caption text-muted" title={`${t(parent.type)} · ${parent.title}`}>
            <ItemTypeIcon type={parent.type} className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{parent.title}</span>
          </span>
        )}
        {!lean && progress.size > 0 && (
          <span className="flex flex-wrap gap-3 text-caption text-muted">
            {ITEM_TYPES.map((type) => {
              const group = progress.get(type);
              return group && (
                <span key={type} className="inline-flex items-center gap-1.5 tabular-nums"
                  aria-label={`${t(type)}: ${group.completed}/${group.total}`}
                  title={`${t(type)}: ${group.completed}/${group.total}`}>
                  <ItemTypeIcon type={type} className="size-4" />
                  {group.completed}/{group.total}
                </span>
              );
            })}
          </span>
        )}
        {(item.tags ?? []).length > 0 && (
          <span className="flex min-w-0 flex-wrap items-center gap-1.5">
            {(item.tags ?? []).slice(0, lean ? 2 : 3).map((tag) => (
              <TagPill key={tag.id} tag={tag} compact />
            ))}
            {(item.tags ?? []).length > (lean ? 2 : 3) && (
              <span
                className="rounded-full border border-border bg-surface-low px-1.5 py-0.5 text-caption text-muted"
                title={(item.tags ?? []).slice(lean ? 2 : 3).map((tag) => tag.name).join(', ')}
              >
                +{(item.tags ?? []).length - (lean ? 2 : 3)}
              </span>
            )}
          </span>
        )}
        {!lean && <span className="flex flex-wrap items-center justify-between gap-2 text-caption text-muted">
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
        </span>}
      </button>
    </article>
  );
}
