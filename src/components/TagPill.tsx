import type { Tag } from '../models/item';
import { tagInk } from '../utils/tag';
import { useI18n } from '../i18n';
import { TrashIcon } from '../assets/Icons';

export default function TagPill({
  tag,
  compact = false,
  onRemove,
  onEdit,
  removeAction,
}: {
  tag: Tag;
  compact?: boolean;
  onRemove?: () => void;
  onEdit?: () => void;
  removeAction?: 'detach' | 'remove';
}) {
  const { t } = useI18n();
  const removed = tag.removedAt !== null;
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 font-medium ${
        compact ? 'text-[0.6875rem]/4' : 'text-caption'
      } ${
        tag.color
          ? 'border-black/10'
          : 'border-border bg-surface-low text-muted'
      } ${removed ? 'opacity-60 grayscale' : ''}`}
      style={tag.color ? { backgroundColor: tag.color, color: tagInk(tag.color) } : undefined}
      title={removed ? t('Removed') : tag.name}
    >
      {onEdit ? (
        <button
          type="button"
          className="min-w-0 truncate text-left"
          title={removed ? t('Removed') : t('Edit tag "{name}"', { name: tag.name })}
          onClick={onEdit}
        >
          {tag.name}
        </button>
      ) : (
        <span className="truncate">{tag.name}</span>
      )}
      {onRemove && (
        <button
          type="button"
          className="-mr-0.5 inline-grid size-4 place-items-center rounded-full hover:bg-black/10"
          aria-label={
            removeAction === 'remove'
              ? t('Remove tag "{name}"', { name: tag.name })
              : t('Detach tag "{name}"', { name: tag.name })
          }
          title={
            removeAction === 'remove'
              ? t('Remove tag "{name}"', { name: tag.name })
              : t('Detach tag "{name}"', { name: tag.name })
          }
          onClick={onRemove}
        >
          {removeAction === 'remove' ? <TrashIcon /> : (
            <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="m4 4 8 8m0-8-8 8" />
            </svg>
          )}
        </button>
      )}
    </span>
  );
}
