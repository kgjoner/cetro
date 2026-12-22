import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Item } from '../models/item';
import { useI18n } from '../i18n';
import { useItemStore } from '../stores/item';
import { typeRank } from '../utils/item';
import ItemRow from './ItemRow';
import ItemTypeIcon from './ItemTypeIcon';

type Props = {
  parent: Item;
};

const RECENT_LIMIT = 12;

export default function ItemChildCombobox({ parent }: Props) {
  const { t } = useI18n();
  const allItems = useItemStore((state) => state.allItems);
  const openCreate = useItemStore((state) => state.openCreate);
  const attachExistingChild = useItemStore(
    (state) => state.attachExistingChild,
  );
  const [expanded, setExpanded] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const trimmedQuery = query.trim();
  const normalizedQuery = debouncedQuery.trim().toLocaleLowerCase();
  const normalizedIdQuery = normalizedQuery.startsWith('#')
    ? normalizedQuery.slice(1)
    : normalizedQuery;

  const eligibleItems = useMemo(
    () =>
      allItems.filter(
        (candidate) =>
          candidate.parentId === null &&
          candidate.id !== parent.id &&
          typeRank[candidate.type] > typeRank[parent.type],
      ),
    [allItems, parent.id, parent.type],
  );
  const matches = useMemo(() => {
    if (!normalizedQuery)
      return [...eligibleItems]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id)
        .slice(0, RECENT_LIMIT);
    return eligibleItems.filter(
      (candidate) =>
        candidate.title.toLocaleLowerCase().includes(normalizedQuery) ||
        String(candidate.id).includes(normalizedIdQuery),
    );
  }, [eligibleItems, normalizedIdQuery, normalizedQuery]);
  const totalRows = matches.length + 1;
  const createLabel =
    trimmedQuery.length > 0
      ? t('+ Create "{query}"', { query: trimmedQuery })
      : t('+ Create new child');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 250);
    return () => window.clearTimeout(timer);
  }, [query]);
  useEffect(() => {
    if (!expanded) return;
    inputRef.current?.focus();
  }, [expanded]);
  useEffect(() => {
    setActiveIndex((index) => Math.max(0, Math.min(index, totalRows - 1)));
  }, [totalRows]);

  const handleCreate = () => {
    openCreate(parent.id, trimmedQuery);
    setExpanded(false);
    setOpen(false);
    setActiveIndex(0);
    setQuery('');
    setDebouncedQuery('');
  };
  const handleAttach = async (item: Item) => {
    const attached = await attachExistingChild(item.id, parent.id);
    if (!attached) return;
    setQuery('');
    setDebouncedQuery('');
    setOpen(true);
    setActiveIndex(0);
    window.requestAnimationFrame(() => inputRef.current?.focus());
  };

  if (!expanded) {
    return (
      <button
        type="button"
        className="mt-3 block rounded-md border border-border px-3 py-2 text-label hover:bg-surface-low"
        onClick={() => setExpanded(true)}
      >
        {t('Add child')}
      </button>
    );
  }

  return (
    <div
      className="relative mt-3"
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget)) return;
        setOpen(false);
        setActiveIndex(0);
        if (!query.trim()) setExpanded(false);
      }}
    >
      <input
        ref={inputRef}
        role="combobox"
        aria-label={t('Add child')}
        aria-expanded={open}
        aria-controls={open ? `${listId}-menu` : undefined}
        aria-activedescendant={
          open
            ? activeIndex === 0
              ? `${listId}-create`
              : `${listId}-${matches[activeIndex - 1]?.id ?? 'create'}`
            : undefined
        }
        value={query}
        placeholder={t('Search existing items or type a title to create...')}
        className="min-h-11 w-full rounded-md border border-border bg-surface-sunken px-3 text-label"
        onFocus={() => {
          setOpen(true);
          setActiveIndex(0);
        }}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
          setActiveIndex(0);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
            if (!query.trim()) {
              setExpanded(false);
            }
            return;
          }
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setOpen(true);
            setActiveIndex((index) =>
              Math.max(
                0,
                Math.min(
                  totalRows - 1,
                  index + (event.key === 'ArrowDown' ? 1 : -1),
                ),
              ),
            );
            return;
          }
          if (event.key === 'Enter' && open) {
            event.preventDefault();
            if (activeIndex === 0) {
              handleCreate();
              return;
            }
            const selected = matches[activeIndex - 1];
            if (selected) void handleAttach(selected);
          }
        }}
      />
      {open && (
        <div
          id={`${listId}-menu`}
          className="absolute right-0 z-30 mt-1 max-h-[20rem] w-full overflow-auto rounded-md border border-border bg-surface-sunken p-2 shadow-lg"
        >
          <p className="mb-1 px-2 text-caption text-muted">{t('Create')}</p>
          <ul id={listId} role="listbox" aria-label={t('Children')}>
            <li
              id={`${listId}-create`}
              role="option"
              aria-selected={activeIndex === 0}
              className="mb-2"
              onMouseMove={() => setActiveIndex(0)}
              onMouseDown={(event) => event.preventDefault()}
            >
              <button
                type="button"
                className={`flex min-h-11 w-full items-center rounded-sm px-3 py-2 text-left text-label ${activeIndex === 0 ? 'bg-surface-low' : 'hover:bg-surface-low'}`}
                onClick={handleCreate}
              >
                {createLabel}
              </button>
            </li>
          </ul>
          <p className="mb-1 px-2 text-caption text-muted">
            {t('Unparented items')}
          </p>
          <ul role="listbox" aria-label={t('Unparented items')}>
            {matches.map((candidate, index) => {
              const optionIndex = index + 1;
              return (
                <li
                  key={candidate.id}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={activeIndex === optionIndex}
                  className={`flex cursor-pointer items-center gap-2 rounded px-2 py-2 ${activeIndex === optionIndex ? 'bg-surface-low' : ''}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseMove={() => setActiveIndex(optionIndex)}
                  onClick={() => void handleAttach(candidate)}
                >
                  <ItemTypeIcon
                    type={candidate.type}
                    className="size-4 shrink-0"
                  />
                  <span className="min-w-0 flex-1 truncate">
                    {candidate.title}
                  </span>
                  <span className="text-caption text-muted">
                    {t(candidate.type)}
                  </span>
                </li>
              );
            })}
          </ul>
          {normalizedQuery && matches.length === 0 && (
            <p className="px-3 py-2 text-caption text-muted">
              {t(
                "No unparented items match. Items that already have a parent aren't shown.",
              )}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
