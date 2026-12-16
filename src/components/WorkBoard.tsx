import { BOARD_STATUSES, type Item, type ItemStatus } from '../models/item';
import { BoardIcon, CloseIcon, MoreIcon, PlusIcon } from '../assets/Icons';
import { useItemStore } from '../stores/item';
import { useEffect } from 'react';

import ItemCard from './ItemCard';
import WorkBoardHeader from './WorkBoardHeader';
import WorkBoardToolBar from './WorkBoardToolBar';
import BaseButton from './base/BaseButton';
import './work-board.css';

const statusClass: Record<(typeof BOARD_STATUSES)[number], string> = {
  Backlog: 'status-backlog',
  'Waiting execution': 'status-waiting-execution',
  Execution: 'status-execution',
  'Waiting validation': 'status-waiting-validation',
  Validation: 'status-validation',
  Done: 'status-done',
};

function subtractMonths(date: Date, count: number) {
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() - count);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, lastDay));
}

export default function WorkBoard() {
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
  if (retentionPeriod === 'day') doneCutoffDate.setDate(doneCutoffDate.getDate() - 1);
  else if (retentionPeriod === 'twoWeeks') doneCutoffDate.setDate(doneCutoffDate.getDate() - 14);
  else if (retentionPeriod === 'month') subtractMonths(doneCutoffDate, 1);
  else if (retentionPeriod === 'quarter') subtractMonths(doneCutoffDate, 3);
  else doneCutoffDate.setDate(doneCutoffDate.getDate() - 7);
  const doneCutoff = doneCutoffDate.getTime();
  const boardItems = visibleItems.filter((item) => item.status !== 'Canceled' && (
    item.status !== 'Done' || (item.completedAt !== null && Date.parse(item.completedAt) >= doneCutoff)
  ));

  const itemsByStatus = Object.fromEntries(
    BOARD_STATUSES.map((status) => [
      status,
      boardItems.filter((item) => item.status === status),
    ]),
  ) as Record<ItemStatus, Item[]>;

  return (
    <div className="board-page">
      <WorkBoardHeader />

      <WorkBoardToolBar itemsCount={boardItems.length} />

      {loadError && (
        <div className="inline-error" role="alert">
          <span>{loadError}</span>
          <button type="button" onClick={() => void loadItems(activeType)}>
            Retry
          </button>
          <BaseButton
            className="error-dismiss"
            type="button"
            aria-label="Dismiss error"
            onClick={dismissError}
          >
            <CloseIcon />
          </BaseButton>
        </div>
      )}

      <section className="board" aria-label={`${activeType} status board`}>
        {BOARD_STATUSES.map((status, index) => (
          <section
            key={status}
            className={`status-column ${draggedId !== null ? 'is-drop-ready' : ''}`}
            aria-label={`${status}, ${itemsByStatus[status].length} items`}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              if (draggedId !== null) void moveItem(draggedId, status);
              setDraggedId(null);
            }}
          >
            <header className="column-heading">
              <span
                className={`column-marker ${statusClass[status]}`}
                aria-hidden="true"
              />
              <h2>{status}</h2>
              <span className="column-count">
                {itemsByStatus[status].length}
              </span>
              {index === 0 && (
                <button
                  type="button"
                  className="column-menu"
                  aria-label={`More options for ${status}`}
                >
                  <MoreIcon />
                </button>
              )}
            </header>
            <div className="column-items">
              {loading ? (
                <div className="skeleton-card" aria-label="Loading items">
                  <i />
                  <i />
                  <i />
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
                <div className="column-empty">No items</div>
              )}
            </div>
          </section>
        ))}

        {!loading && boardItems.length === 0 && !loadError && (
          <div className="board-empty">
            <span className="empty-mark">
              <BoardIcon />
            </span>
            <strong>No {activeType.toLowerCase()} items yet</strong>
            <span>Create an item to start organizing this level.</span>
            <BaseButton type="button" variant="secondary" onClick={openCreate}>
              <PlusIcon />
              New item
            </BaseButton>
          </div>
        )}
      </section>
    </div>
  );
}
