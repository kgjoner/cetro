import { useEffect, useMemo, useRef, useState } from 'react';
import type { Item, ItemType } from '../models/item';
import { useItemStore } from '../stores/item';
import { useI18n } from '../i18n';
import ItemTypeIcon from './ItemTypeIcon';
import ItemRow from './ItemRow';

const typeRank: Record<ItemType, number> = {
  Goal: 0,
  Area: 1,
  Project: 2,
  Initiative: 3,
  Task: 4,
};
const statusRank: Record<Item['status'], number> = {
  Validation: 0,
  'Waiting validation': 1,
  Execution: 2,
  'Waiting execution': 3,
  Backlog: 4,
  Done: 5,
  Canceled: 6,
};
const priorityRank: Record<NonNullable<Item['priority']>, number> = {
  highest: 0,
  high: 1,
  medium: 2,
  low: 3,
  lowest: 4,
};
const compareChildren = (a: Item, b: Item) =>
  statusRank[a.status] - statusRank[b.status] ||
  (a.priority ? priorityRank[a.priority] : 5) -
    (b.priority ? priorityRank[b.priority] : 5) ||
  a.title.localeCompare(b.title);

export default function ItemRelations({ item }: { item: Item | null }) {
  const { t } = useI18n();
  const allItems = useItemStore((state) => state.allItems);
  const loadAllItems = useItemStore((state) => state.loadAllItems);
  const updatePanel = useItemStore((state) => state.updatePanel);
  const openItem = useItemStore((state) => state.openItem);
  const openCreate = useItemStore((state) => state.openCreate);
  const panel = useItemStore((state) => state.panel);
  const input = panel?.input;
  const [query, setQuery] = useState('');
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [modalQuery, setModalQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(20);
  const selectorRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void loadAllItems();
  }, [loadAllItems]);
  const currentId = item?.id;
  const parent = allItems.find((candidate) => candidate.id === input?.parentId);
  const candidates = useMemo(() => {
    const descendants = new Set<number>();
    let frontier = [currentId].filter((id): id is number => id !== undefined);
    while (frontier.length) {
      const next = allItems
        .filter(
          (candidate) =>
            candidate.parentId !== null &&
            frontier.includes(candidate.parentId),
        )
        .map((candidate) => candidate.id);
      next.forEach((id) => descendants.add(id));
      frontier = next;
    }
    return allItems.filter(
      (candidate) =>
        candidate.id !== currentId &&
        !descendants.has(candidate.id) &&
        typeRank[candidate.type] < typeRank[input?.type ?? 'Task'],
    );
  }, [allItems, currentId, input?.type]);
  const parentMatches = candidates
    .filter((candidate) =>
      candidate.title.toLowerCase().includes(query.toLowerCase()),
    )
    .slice(0, 8);
  const children = allItems
    .filter((candidate) => candidate.parentId === currentId)
    .sort(compareChildren);
  const matchingChildren = children.filter((candidate) =>
    candidate.title.toLowerCase().includes(modalQuery.toLowerCase()),
  );
  const visibleChildren = matchingChildren.slice(0, visibleCount);

  useEffect(() => {
    if (!showAll || !sentinelRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting))
          setVisibleCount((count) =>
            Math.min(count + 20, matchingChildren.length),
          );
      },
      { rootMargin: '128px' },
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [showAll, matchingChildren.length]);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (
        selectorRef.current &&
        !selectorRef.current.contains(event.target as Node)
      )
        setSelectorOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  if (!input) return null;
  const selectable = typeRank[input.type] > 0;

  return (
    <section
      className="mt-8 border-t border-border pt-6"
      aria-label={t('Parent and children')}
    >
      <h2 className="mb-3 text-label font-semibold">{t('Parent')}</h2>
      {selectable ? (
        <div className="relative max-w-2xl" ref={selectorRef}>
          {parent ? (
            <div className="flex min-h-11 items-center gap-2 rounded-md border border-border px-3">
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2 text-left hover:text-action"
                onClick={() => openItem(parent.id)}
              >
                <ItemTypeIcon
                  type={parent.type}
                  className="size-4 shrink-0"
                  style={{ color: parent.color ?? undefined }}
                />
                <span className="truncate">{parent.title}</span>
                <span className="shrink-0 text-caption text-muted">
                  {t(parent.type)}
                </span>
              </button>
              <button
                type="button"
                className="text-caption text-muted hover:text-action"
                onClick={() => {
                  updatePanel({ parentId: null });
                  setQuery('');
                }}
                aria-label={t('Remove parent')}
              >
                ×
              </button>
            </div>
          ) : (
            <input
              aria-label={t('Search parent items')}
              value={query}
              onFocus={() => setSelectorOpen(true)}
              onChange={(event) => {
                setQuery(event.target.value);
                setSelectorOpen(true);
              }}
              placeholder={t('Search parent items…')}
              className="min-h-11 w-full rounded-md border border-border bg-surface-sunken px-3 outline-none focus:border-action"
            />
          )}
          {selectorOpen && !parent && (
            <ul
              role="listbox"
              className="absolute z-10 mt-1 max-h-64 w-full overflow-auto rounded-md border border-border bg-surface-sunken p-1 shadow-lg"
            >
              {parentMatches.map((candidate) => (
                <li key={candidate.id}>
                  <button
                    type="button"
                    role="option"
                    className="flex w-full items-center gap-2 rounded px-2 py-2 text-left hover:bg-surface-low"
                    onClick={() => {
                      updatePanel({ parentId: candidate.id });
                      setSelectorOpen(false);
                      setQuery('');
                    }}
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
                  </button>
                </li>
              ))}
              {!parentMatches.length && (
                <li className="px-3 py-2 text-caption text-muted">
                  {t('No matching parent items')}
                </li>
              )}
            </ul>
          )}
        </div>
      ) : (
        <p className="text-caption text-muted">
          {t('No higher item type is available.')}
        </p>
      )}

      {item && (
        <div className="mt-7 max-w-3xl">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-label font-semibold">{t('Children')}</h2>
            <span className="text-caption text-muted">{children.length}</span>
          </div>
          {children.length ? (
            <ul className="divide-y divide-border rounded-md border border-border">
              {children.slice(0, 10).map((child) => (
                <ItemRow
                  key={child.id}
                  item={child}
                  openItem={(id) => openItem(id)}
                />
              ))}
            </ul>
          ) : (
            <p className="py-2 text-caption text-muted">
              {t('No child items yet.')}
            </p>
          )}
          {children.length > 10 && (
            <button
              type="button"
              className="mt-2 text-label text-focus hover:underline"
              onClick={() => {
                setVisibleCount(20);
                setModalQuery('');
                setShowAll(true);
              }}
            >
              {t('Display all')} ({children.length})
            </button>
          )}
          {item.type !== 'Task' && (
            <button
              type="button"
              className="mt-3 block rounded-md border border-border px-3 py-2 text-label hover:bg-surface-low"
              onClick={() => openCreate(item.id)}
            >
              {t('Add child')}
            </button>
          )}
        </div>
      )}
      {showAll && item && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/35 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowAll(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="children-modal-title"
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.stopPropagation();
                setShowAll(false);
              }
            }}
            onMouseDown={(event) => event.stopPropagation()}
            className="flex max-h-[min(42rem,90vh)] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-canvas shadow-xl"
          >
            <header className="border-b border-border p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 id="children-modal-title" className="font-semibold">
                  {t('Children')} · {item.title}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAll(false)}
                  aria-label={t('Close')}
                  className="rounded px-2 py-1 hover:bg-surface-low"
                >
                  ×
                </button>
              </div>
              <input
                autoFocus
                value={modalQuery}
                onChange={(event) => {
                  setModalQuery(event.target.value);
                  setVisibleCount(20);
                }}
                placeholder={t('Search children…')}
                aria-label={t('Search children')}
                className="min-h-11 w-full rounded-md border border-border bg-surface px-3 outline-none focus:border-action"
              />
            </header>
            <div className="min-h-0 flex-1 overflow-auto p-3">
              <ul className="divide-y divide-border rounded-md border border-border">
                {visibleChildren.map((child) => (
                  <ItemRow
                    key={child.id}
                    item={child}
                    openItem={(id) => {
                      setShowAll(false);
                      openItem(id);
                    }}
                  />
                ))}
              </ul>
              <div ref={sentinelRef} className="h-4" />
              {visibleChildren.length === 0 && (
                <p className="py-8 text-center text-caption text-muted">
                  {t('No matching child items')}
                </p>
              )}
            </div>
            <footer className="border-t border-border px-4 py-3 text-caption text-muted">
              {t('Showing {shown} of {total}', {
                shown: visibleChildren.length,
                total: matchingChildren.length,
              })}
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}
