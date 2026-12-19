import { boardStatuses, type Item, type ItemStatus } from '../models/item';
import { BoardIcon, CloseIcon, PlusIcon } from '../assets/Icons';
import { useItemStore } from '../stores/item';
import { useEffect, useMemo, useState } from 'react';
import { useI18n, translateError } from '../i18n';
import {
  byPriority,
  effectiveColor,
  hasAncestor,
  indexChildren,
} from '../utils/item';

import ItemCard from './ItemCard';
import WorkBoardHeader from './WorkBoardHeader';
import WorkBoardToolBar from './WorkBoardToolBar';
import BaseButton from './base/BaseButton';
import WorkBoardColumn from './WorkBoardColumn';

function subtractMonths(date: Date, count: number) {
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() - count);
  const lastDay = new Date(
    date.getFullYear(),
    date.getMonth() + 1,
    0,
  ).getDate();
  date.setDate(Math.min(day, lastDay));
}

export default function WorkBoard() {
  const { t } = useI18n();
  const activeType = useItemStore((state) => state.activeType);
  const items = useItemStore((state) => state.items);
  const allItems = useItemStore((state) => state.allItems);
  const loadAllItems = useItemStore((state) => state.loadAllItems);
  const [parentId, setParentId] = useState<number | null>(null);
  const [lean, setLean] = useState(
    () => localStorage.getItem('cetro-board-lean') === 'true',
  );
  const toggleLean = () => {
    const next = !lean;
    setLean(next);
    localStorage.setItem('cetro-board-lean', String(next));
  };
  const retentionPeriod = useItemStore((state) => state.retentionPeriod);
  const itemsType = useItemStore((state) => state.itemsType);
  const loading = useItemStore((state) => state.loading);
  const loadError = useItemStore((state) => state.loadError);
  const draggedId = useItemStore((state) => state.draggedId);
  const loadItems = useItemStore((state) => state.loadItems);
  const openCreate = useItemStore((state) => state.openCreate);
  const openItem = useItemStore((state) => state.openItem);
  const moveItem = useItemStore((state) => state.moveItem);
  const setDraggedId = useItemStore((state) => state.setDraggedId);
  const dismissError = useItemStore((state) => state.dismissError);

  useEffect(() => {
    void loadItems(activeType);
  }, [activeType, loadItems]);

  useEffect(() => {
    void loadAllItems();
  }, [loadAllItems]);

  const itemsById = useMemo(
    () => new Map(allItems.map((item) => [item.id, item])),
    [allItems],
  );
  const childrenByParent = useMemo(() => indexChildren(allItems), [allItems]);
  const visibleItems = itemsType === activeType ? items : [];
  const doneCutoffDate = new Date();
  if (retentionPeriod === 'day')
    doneCutoffDate.setDate(doneCutoffDate.getDate() - 1);
  else if (retentionPeriod === 'twoWeeks')
    doneCutoffDate.setDate(doneCutoffDate.getDate() - 14);
  else if (retentionPeriod === 'month') subtractMonths(doneCutoffDate, 1);
  else if (retentionPeriod === 'quarter') subtractMonths(doneCutoffDate, 3);
  else doneCutoffDate.setDate(doneCutoffDate.getDate() - 7);
  const doneCutoff = doneCutoffDate.getTime();
  const boardItems = visibleItems.filter(
    (item) =>
      (parentId === null || hasAncestor(item, parentId, itemsById)) &&
      item.status !== 'Canceled' &&
      (item.status !== 'Done' ||
        (item.completedAt !== null &&
          Date.parse(item.completedAt) >= doneCutoff)),
  );

  const itemsByStatus = Object.fromEntries(
    boardStatuses(activeType).map((status) => [
      status,
      boardItems.filter((item) => item.status === status).sort(byPriority),
    ]),
  ) as Record<ItemStatus, Item[]>;

  return (
    <div className="flex min-w-0 flex-1 flex-col px-8 pb-10 pt-9 max-[56.25rem]:px-5 max-[40.625rem]:px-4 max-[40.625rem]:py-6">
      <WorkBoardHeader />

      <WorkBoardToolBar
        itemsCount={boardItems.length}
        parentId={parentId}
        onParentChange={setParentId}
        lean={lean}
        onToggleLean={toggleLean}
      />

      {loadError && (
        <div
          className="mb-4 -mt-1 flex items-center gap-3 rounded-md border border-danger/30 bg-surface-sunken px-3 py-2.5 text-label text-danger"
          role="alert"
        >
          <span>
            {translateError(
              document.documentElement.lang === 'pt-BR' ||
                document.documentElement.lang === 'es'
                ? document.documentElement.lang
                : 'en',
              loadError,
            )}
          </span>
          <button
            className="ml-auto cursor-pointer underline"
            type="button"
            onClick={() => void loadItems(activeType)}
          >
            {t('Retry')}
          </button>
          <BaseButton
            className="ml-auto size-8"
            type="button"
            aria-label={t('Dismiss error')}
            onClick={dismissError}
            iconOnly
          >
            <CloseIcon />
          </BaseButton>
        </div>
      )}

      <section
        className="relative grid min-h-[25rem] flex-1 auto-cols-[minmax(16rem,17rem)] grid-flow-col items-stretch gap-3 overflow-x-auto px-px pb-4 [scrollbar-width:thin] max-[40.625rem]:auto-cols-[minmax(15.625rem,82vw)]"
        aria-label={`${t(activeType)} ${t('status board')}`}
      >
        {boardStatuses(activeType).map((status) => (
          <WorkBoardColumn
            key={status}
            status={status}
            dragging={draggedId !== null}
            loading={loading}
            onDrop={(event) => {
              event.preventDefault();
              if (draggedId !== null) void moveItem(draggedId, status);
              setDraggedId(null);
            }}
          >
            {itemsByStatus[status].map((item) => {
              const parent =
                item.parentId === null
                  ? undefined
                  : itemsById.get(item.parentId);
              return (
                <ItemCard
                  key={item.id}
                  item={item}
                  draggedId={draggedId}
                  setDraggedId={setDraggedId}
                  openItem={openItem}
                  parent={parent}
                  childrenItems={childrenByParent.get(item.id)}
                  color={effectiveColor(item, itemsById)}
                  lean={lean}
                />
              );
            })}
          </WorkBoardColumn>
        ))}

        {!loading && boardItems.length === 0 && !loadError && (
          <div className="absolute left-1/2 top-[39%] z-10 flex w-[min(19.375rem,80%)] -translate-x-1/2 -translate-y-[35%] flex-col items-center gap-2 rounded-xl border border-border bg-surface p-6 text-center">
            <span className="mb-1 grid size-10 place-items-center rounded-lg bg-action-soft text-action [&_svg]:size-6">
              <BoardIcon />
            </span>
            <strong className="text-body">
              {parentId !== null
                ? t('No items match this parent')
                : t('No {type} items yet', {
                    type: t(activeType).toLowerCase(),
                  })}
            </strong>
            <span className="text-label text-muted">
              {parentId !== null
                ? t('Choose another parent or clear the filter.')
                : t('Create an item to start organizing this level.')}
            </span>
            <BaseButton
              type="button"
              variant="secondary"
              onClick={() =>
                parentId !== null ? setParentId(null) : openCreate()
              }
            >
              {parentId === null && <PlusIcon />}
              {t(parentId !== null ? 'Clear' : 'New item')}
            </BaseButton>
          </div>
        )}
      </section>
    </div>
  );
}
