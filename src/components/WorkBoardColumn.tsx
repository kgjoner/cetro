import React from 'react';
import { useI18n } from '../i18n';
import type { BOARD_STATUSES } from '../models/item';

// const statusClass: Record<(typeof BOARD_STATUSES)[number], string> = {
//   Backlog: 'text-[var(--status-backlog)]',
//   'Waiting execution': 'text-[var(--status-waiting-execution)]',
//   Execution: 'text-[var(--status-execution)]',
//   'Waiting validation': 'text-[var(--status-waiting-validation)]',
//   Validation: 'text-[var(--status-validation)]',
//   Done: 'text-[var(--status-done)]',
// };

type WorkBoardColumnProps = {
  status: (typeof BOARD_STATUSES)[number];
  loading: boolean;
  dragging: boolean;
  onDrop: React.DragEventHandler<HTMLElement>;
  children: React.ReactNode;
};

export default function WorkBoardColumn({
  status,
  loading,
  dragging,
  onDrop,
  children,
}: WorkBoardColumnProps) {
  const { t } = useI18n();
  const itemsLength = React.Children.count(children);

  return (
    <section
      key={status}
      className={`min-h-[25rem] min-w-[14.375rem] max-w-[19.375rem] rounded-lg border border-transparent px-2 pb-3 transition-colors max-[40.625rem]:max-w-none ${dragging ? 'bg-focus-soft' : 'bg-surface-low'}`}
      aria-label={`${t(status)}, ${itemsLength} ${t(itemsLength === 1 ? 'item' : 'items')}`}
      onDragOver={(event) => event.preventDefault()}
      onDrop={onDrop}
    >
      <header className="flex h-12 items-center gap-2 px-0.5">
        {/* <span
          className={`size-2 shrink-0 rounded-full bg-current ${statusClass[status]}`}
          aria-hidden="true"
        /> */}
        <h2 className="m-0 whitespace-nowrap text-label font-semibold">
          {t(status)}
        </h2>
        <span className="inline-grid min-w-5 h-5 place-items-center rounded-full bg-white/70 px-1.5 text-caption tabular-nums text-muted">
          {itemsLength}
        </span>
      </header>
      <div className="grid min-h-30 min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2">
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
          children
        )}
        {!loading && itemsLength === 0 && (
          <div className="px-1 py-3 text-center text-caption text-muted">
            {t('No items')}
          </div>
        )}
      </div>
    </section>
  );
}
