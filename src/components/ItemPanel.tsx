import { STATUS_LABELS } from '../models/item';
import { useEffect, useRef, useState } from 'react';
import {
  PRIORITIES,
  WORKFLOWS,
  type ItemInput,
  type ItemPriority,
  type ItemStatus,
} from '../models/item';
import { inheritedColor, isDirty } from '../utils/item';
import { formatTimestamp } from '../utils/formatters';
import { ChevronIcon, CloseIcon } from '../assets/Icons';
import { useItemStore } from '../stores/item';

import BaseButton from './base/BaseButton';
import DateField from './base/DateField';
import TitleInput from './base/TitleInput';
import MarkdownInput from './base/MarkdownInput';
import SelectField from './base/SelectField';
import { useI18n } from '../i18n';
import PriorityMark from './PriorityMark';
import ItemBreadcrumb from './ItemBreadcrumb';
import ItemRelations from './ItemRelations';
import ErrorBoundary from './base/ErrorBoundary';
import ItemTypeMenu from './ItemTypeMenu';
import TagPicker from './TagPicker';

export default function ItemPanel() {
  const { t, language } = useI18n();
  const panel = useItemStore((state) => state.panel);
  const allItems = useItemStore((state) => state.allItems);
  const itemDetails = useItemStore((state) =>
    panel?.kind === 'edit'
      ? state.itemDetailsById[panel.item.id]
      : undefined,
  );
  const saving = useItemStore((state) => state.saving);
  const updatePanel = useItemStore((state) => state.updatePanel);
  const savePanel = useItemStore((state) => state.savePanel);
  const panelHistory = useItemStore((state) => state.panelHistory);
  const backPanel = useItemStore((state) => state.backPanel);

  const panelRef = useRef<HTMLElement>(null);
  const discardDialogRef = useRef<HTMLDialogElement>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const isNew = panel?.kind === 'create';
  const titleId = `item-panel-${isNew ? 'new' : panel?.kind === 'edit' ? panel.item.id : 'new'}`;
  useEffect(() => {
    panelRef.current?.focus();
  }, []);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) requestClosePanel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmDiscard]);
  useEffect(() => {
    if (confirmDiscard && !discardDialogRef.current?.open) {
      discardDialogRef.current?.showModal();
    }
  }, [confirmDiscard]);
  function requestClosePanel() {
    if (confirmDiscard) return;
    const currentPanel = useItemStore.getState().panel;
    if (currentPanel && isDirty(currentPanel)) {
      setConfirmDiscard(true);
    } else {
      useItemStore.getState().dismissPanel();
    }
  }
  function keepEditing() {
    discardDialogRef.current?.close();
  }
  function discardChanges() {
    discardDialogRef.current?.close();
    setConfirmDiscard(false);
    useItemStore.getState().dismissPanel();
  }
  const update = (patch: Partial<ItemInput>) => updatePanel(patch);
  if (!panel) return null;
  const input = panel.input;
  const inherited = itemDetails?.inheritedColor ??
    (!input.color
      ? inheritedColor(input, new Map(allItems.map((item) => [item.id, item])))
      : null);
  const item = panel.kind === 'edit' ? panel.item : null;
  const titleInvalid = input.title.trim().length === 0;

  return (
    <div
      className="fixed inset-0 z-20 flex justify-end bg-black/25 motion-safe:animate-[scrim-in_140ms_ease-out]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClosePanel();
      }}
    >
      <aside
        className="flex h-full w-[min(53.125rem,calc(100vw-1.375rem))] flex-col border-l border-border bg-canvas shadow-[-0.9375rem_0_2.375rem_rgba(32,41,39,0.12)] outline-none motion-safe:animate-[panel-in_200ms_cubic-bezier(0.2,0.8,0.2,1)] max-[40.625rem]:w-full"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        ref={panelRef}
      >
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-surface-low px-6 max-[40.625rem]:px-4">
          <div className="flex items-center gap-2 text-label text-muted [&_svg]:size-3">
            {panelHistory.length > 0 && (
              <button
                type="button"
                onClick={backPanel}
                className="mr-1 rounded px-2 py-1 text-label text-focus hover:bg-surface"
                aria-label={t('Back to previous item')}
              >
                ← {t('Back')}
              </button>
            )}
            <span>
              {isNew ? t('New item') : `${t(item?.type ?? '')} ${t('item')}`}
            </span>
            <ChevronIcon />
            <span>{t(STATUS_LABELS[input.status])}</span>
          </div>
          <BaseButton
            type="button"
            aria-label={t('Close item details')}
            onClick={requestClosePanel}
            iconOnly
          >
            <CloseIcon />
          </BaseButton>
        </header>

        <div className="min-h-0 flex-1 overflow-auto px-8 py-7 max-[40.625rem]:px-4 max-[40.625rem]:py-6">
          <div className="mb-4">
            <ItemBreadcrumb input={input} itemId={item?.id} />
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <TitleInput
                  id={titleId}
                  value={input.title}
                  onChange={(value) => update({ title: value })}
                  placeholder={t('Item title')}
                />
              </div>
              <ItemTypeMenu />
            </div>
            <TagPicker />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_14rem] items-start gap-7 max-[56.25rem]:grid-cols-[minmax(0,1fr)_12.8rem] max-[40.625rem]:grid-cols-1">
            <div className="min-w-0">
              <MarkdownInput
                onChange={(value) => update({ description: value })}
              />
              <ErrorBoundary
                fallback={<div>{t('Failed to load item relations.')}</div>}
              >
                <ItemRelations item={item} />
              </ErrorBoundary>
            </div>
            <div className="min-w-0 border-l border-border px-3 py-3 max-[40.625rem]:border-l-0 max-[40.625rem]:px-0">
              <SelectField
                id="item-status"
                label={t('Status')}
                wrapperClassName="mb-5 w-full"
                value={input.status}
                onChange={(event) =>
                  update({ status: event.target.value as ItemStatus })
                }
              >
                {WORKFLOWS[input.type].map((status) => (
                  <option key={status} value={status}>
                    {t(STATUS_LABELS[status])}
                  </option>
                ))}
              </SelectField>
              <SelectField
                id="item-priority"
                label={t('Priority')}
                wrapperClassName="mb-5 w-full"
                value={input.priority ?? ''}
                onChange={(event) =>
                  update({
                    priority: (event.target.value ||
                      null) as ItemPriority | null,
                  })
                }
              >
                <option value="">{t('No priority')}</option>
                {PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    <PriorityMark priority={priority} />
                    {t(priority)}
                  </option>
                ))}
              </SelectField>
              <DateField
                id="start-date"
                label={t('Start date')}
                value={input.startDate}
                onChange={(value) => update({ startDate: value })}
              />
              <DateField
                id="due-date"
                label={t('Due date')}
                value={input.dueDate}
                onChange={(value) => update({ dueDate: value })}
              />
              <DateField
                id="target-date"
                label={t('Target date')}
                value={input.targetDate}
                onChange={(value) => update({ targetDate: value })}
              />
              <label
                htmlFor="item-color"
                className="my-5 flex items-center justify-between gap-3 text-label text-muted"
              >
                {t('Color')}
                <span className="flex items-center gap-2">
                  <input
                    id="item-color"
                    type="color"
                    value={input.color ?? '#777777'}
                    onChange={(event) => update({ color: event.target.value })}
                    className="size-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
                  />
                  {input.color && (
                    <button
                      type="button"
                      className="text-caption text-action hover:underline"
                      onClick={() => update({ color: null })}
                    >
                      {t('Clear')}
                    </button>
                  )}
                </span>
              </label>
              {inherited && <p className="-mt-3 mb-5 text-caption text-muted">{t('Color inherited from parent.')}</p>}
              <div className="mt-6 grid gap-3 border-t border-border pt-4 max-[40.625rem]:grid-cols-2">
                <div className="grid gap-1">
                  <span className="text-caption text-muted">
                    {t('Created')}
                  </span>
                  <time className="text-label tabular-nums">
                    {item
                      ? formatTimestamp(item.createdAt, language)
                      : t('Set when saved')}
                  </time>
                </div>
                <div className="grid gap-1">
                  <span className="text-caption text-muted">
                    {t('Updated')}
                  </span>
                  <time className="text-label tabular-nums">
                    {item
                      ? formatTimestamp(item.updatedAt, language)
                      : t('Set when saved')}
                  </time>
                </div>
              </div>
            </div>
          </div>
        </div>
        <footer className="flex h-[4.25rem] shrink-0 items-center justify-end gap-2 border-t border-border bg-surface px-6 max-[40.625rem]:px-4">
          <button
            type="button"
            className="inline-flex min-h-10 items-center justify-center rounded-md border border-border bg-surface px-3 hover:bg-surface-low"
            onClick={requestClosePanel}
          >
            {t('Cancel')}
          </button>
          <button
            type="button"
            className="inline-flex min-h-10 items-center justify-center rounded-md bg-action px-3 text-white hover:bg-action-hover disabled:cursor-not-allowed disabled:opacity-55"
            onClick={() => void savePanel()}
            disabled={saving || titleInvalid}
          >
            {saving
              ? t('Saving…')
              : isNew
                ? t('Create item')
                : t('Save changes')}
          </button>
        </footer>
      </aside>
      <dialog
        ref={discardDialogRef}
        onCancel={(event) => {
          event.preventDefault();
          discardDialogRef.current?.close();
          setConfirmDiscard(false);
        }}
        onClose={() => setConfirmDiscard(false)}
        aria-labelledby="discard-changes-title"
        className="m-auto max-w-md rounded-lg border border-border bg-surface p-6 text-font backdrop:bg-black/40"
      >
        <h3 id="discard-changes-title" className="font-semibold">
          {t('Discard your unsaved changes?')}
        </h3>
        <p className="mt-3 text-label text-muted">
          {t('Your changes have not been saved.')}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <BaseButton type="button" variant="neutral" onClick={keepEditing}>
            {t('Keep editing')}
          </BaseButton>
          <BaseButton type="button" variant="primary" onClick={discardChanges}>
            {t('Discard changes')}
          </BaseButton>
        </div>
      </dialog>
    </div>
  );
}
