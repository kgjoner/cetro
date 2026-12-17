import { BOARD_STATUSES, type Item, type ItemStatus } from '../models/item';
import { BoardIcon, CloseIcon, MoreIcon, PlusIcon } from '../assets/Icons';
import { useItemStore } from '../stores/item';
import { useEffect } from 'react';

import ItemCard from './ItemCard';
import WorkBoardHeader from './WorkBoardHeader';
import WorkBoardToolBar from './WorkBoardToolBar';
import BaseButton from './base/BaseButton';
import { useI18n, translateError } from '../i18n';
import { byPriority } from '../utils/item';

const statusClass: Record<(typeof BOARD_STATUSES)[number], string> = {
  Backlog: 'text-[var(--status-backlog)]',
  'Waiting execution': 'text-[var(--status-waiting-execution)]',
  Execution: 'text-[var(--status-execution)]',
  'Waiting validation': 'text-[var(--status-waiting-validation)]',
  Validation: 'text-[var(--status-validation)]',
  Done: 'text-[var(--status-done)]',
};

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
      item.status !== 'Canceled' &&
      (item.status !== 'Done' ||
        (item.completedAt !== null &&
          Date.parse(item.completedAt) >= doneCutoff)),
  );

  const itemsByStatus = Object.fromEntries(
    BOARD_STATUSES.map((status) => [
      status,
      boardItems.filter((item) => item.status === status).sort(byPriority),
    ]),
  ) as Record<ItemStatus, Item[]>;

  return (
    <div className="flex min-w-0 flex-1 flex-col px-8 pb-10 pt-9 max-[56.25rem]:px-5 max-[40.625rem]:px-4 max-[40.625rem]:py-6">
      <WorkBoardHeader />

      <WorkBoardToolBar itemsCount={boardItems.length} />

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
        className="relative grid min-h-[25rem] flex-1 auto-cols-[minmax(14.375rem,1fr)] grid-flow-col items-stretch gap-3 overflow-x-auto px-px pb-4 [scrollbar-width:thin] max-[40.625rem]:auto-cols-[minmax(15.625rem,82vw)]"
        aria-label={`${t(activeType)} ${t('status board')}`}
      >
        {BOARD_STATUSES.map((status, index) => (
          <section
            key={status}
            className={`min-h-[25rem] min-w-[14.375rem] max-w-[19.375rem] rounded-lg border border-transparent px-2 pb-3 transition-colors max-[40.625rem]:max-w-none ${draggedId !== null ? 'bg-focus-soft' : 'bg-surface-low'}`}
            aria-label={`${t(status)}, ${itemsByStatus[status].length} ${t(itemsByStatus[status].length === 1 ? 'item' : 'items')}`}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              if (draggedId !== null) void moveItem(draggedId, status);
              setDraggedId(null);
            }}
          >
            <header className="flex h-12 items-center gap-2 px-0.5">
              <span
                className={`size-2 shrink-0 rounded-full bg-current ${statusClass[status]}`}
                aria-hidden="true"
              />
              <h2 className="m-0 whitespace-nowrap text-label font-semibold">
                {t(status)}
              </h2>
              <span className="inline-grid min-w-5 h-5 place-items-center rounded-full bg-white/70 px-1.5 text-caption tabular-nums text-muted">
                {itemsByStatus[status].length}
              </span>
              {index === 0 && (
                <button
                  type="button"
                  className="ml-auto grid size-8 place-items-center rounded-md bg-transparent text-muted opacity-75 hover:bg-surface hover:opacity-100 [&_svg]:size-4"
                  aria-label={`${t('More options for')} ${t(status)}`}
                >
                  <MoreIcon />
                </button>
              )}
            </header>
            <div className="grid min-h-30 content-start gap-2">
              {loading ? (
                <div
                  className="grid gap-3 rounded-lg border border-border bg-surface p-4"
                  aria-label={t('Loading items')}
                >
                  <i className="h-2 w-3/4 rounded-full bg-surface-low" />
                  <i className="h-2 w-full rounded-full bg-surface-low" />
                  <i className="h-2 w-1/2 rounded-full bg-surface-low" />
                </div>
              ) : (
                itemsByStatus[status].map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    draggedId={draggedId}
                    setDraggedId={setDraggedId}
                    openItem={openItem}
                  />
                ))
              )}
              {!loading && itemsByStatus[status].length === 0 && (
                <div className="px-1 py-3 text-center text-caption text-muted">
                  {t('No items')}
                </div>
              )}
            </div>
          </section>
        ))}

        {!loading && boardItems.length === 0 && !loadError && (
          <div className="absolute left-1/2 top-[39%] z-10 flex w-[min(19.375rem,80%)] -translate-x-1/2 -translate-y-[35%] flex-col items-center gap-2 rounded-xl border border-border bg-surface p-6 text-center">
            <span className="mb-1 grid size-10 place-items-center rounded-lg bg-action-soft text-action [&_svg]:size-6">
              <BoardIcon />
            </span>
            <strong className="text-body">
              {t('No {type} items yet', { type: t(activeType).toLowerCase() })}
            </strong>
            <span className="text-label text-muted">
              {t('Create an item to start organizing this level.')}
            </span>
            <BaseButton type="button" variant="secondary" onClick={openCreate}>
              <PlusIcon />
              {t('New item')}
            </BaseButton>
          </div>
        )}
      </section>
    </div>
  );
}
