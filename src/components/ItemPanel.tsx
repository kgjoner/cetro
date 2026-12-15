import { useEffect, useRef } from 'react';
import { STATUSES, type ItemInput, type ItemStatus } from '../models/item';
import { isDirty } from '../utils/item';
import { formatTimestamp } from '../utils/formatters';
import { ChevronDownIcon, ChevronIcon, CloseIcon } from '../assets/Icons';
import { useItemStore } from '../stores/item';

import BaseButton from './base/BaseButton';
import DateField from './base/DateField';
import TitleInput from './base/TitleInput';
import MarkdownInput from './base/MarkdownInput';
import './item-panel.css';

export default function ItemPanel() {
  const panel = useItemStore((state) => state.panel);
  const saving = useItemStore((state) => state.saving);
  const updatePanel = useItemStore((state) => state.updatePanel);
  const savePanel = useItemStore((state) => state.savePanel);

  const panelRef = useRef<HTMLElement>(null);
  const isNew = panel?.kind === 'create';
  const titleId = `item-panel-${isNew ? 'new' : panel?.kind === 'edit' ? panel.item.id : 'new'}`;
  useEffect(() => {
    panelRef.current?.focus();
  }, []);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') requestClosePanel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  const update = (patch: Partial<ItemInput>) => updatePanel(patch);
  if (!panel) return null;
  const input = panel.input;
  const item = panel.kind === 'edit' ? panel.item : null;
  const titleInvalid = input.title.trim().length === 0;

  return (
    <div
      className="panel-scrim"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClosePanel();
      }}
    >
      <aside
        className="item-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        ref={panelRef}
      >
        <header className="panel-header">
          <div className="panel-context">
            <span>{isNew ? 'New item' : `${item?.type} item`}</span>
            <ChevronIcon />
            <span>{input.status}</span>
          </div>
          <BaseButton
            type="button"
            aria-label="Close item details"
            onClick={requestClosePanel}
            iconOnly
          >
            <CloseIcon />
          </BaseButton>
        </header>
        <div className="panel-scroll">
          <div className="panel-title-block">
            <span className="panel-type-label">{input.type}</span>
            <TitleInput
              id={titleId}
              value={input.title}
              onChange={(value) => update({ title: value })}
              placeholder="Item title"
            />
          </div>
          <div className="detail-layout">
            <div className="description-section">
              <MarkdownInput
                onChange={(value) => update({ description: value })}
              />
            </div>
            <div className="dates-section">
              <label className="field-label" htmlFor="item-status">
                Status
              </label>
              <div className="select-wrap panel-select-wrap">
                <select
                  id="item-status"
                  value={input.status}
                  onChange={(event) =>
                    update({ status: event.target.value as ItemStatus })
                  }
                >
                  {STATUSES.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
                <ChevronDownIcon />
              </div>
              <DateField
                id="start-date"
                label="Start date"
                value={input.startDate}
                onChange={(value) => update({ startDate: value })}
              />
              <DateField
                id="due-date"
                label="Due date"
                value={input.dueDate}
                onChange={(value) => update({ dueDate: value })}
              />
              <DateField
                id="target-date"
                label="Target date"
                value={input.targetDate}
                onChange={(value) => update({ targetDate: value })}
              />
              <div className="system-fields">
                <div>
                  <span>Created</span>
                  <time>
                    {item ? formatTimestamp(item.createdAt) : 'Set when saved'}
                  </time>
                </div>
                <div>
                  <span>Updated</span>
                  <time>
                    {item ? formatTimestamp(item.updatedAt) : 'Set when saved'}
                  </time>
                </div>
              </div>
            </div>
          </div>
        </div>
        <footer className="panel-footer">
          <button
            type="button"
            className="button button-secondary"
            onClick={requestClosePanel}
          >
            Cancel
          </button>
          <button
            type="button"
            className="button button-primary"
            onClick={() => void savePanel()}
            disabled={saving || titleInvalid}
          >
            {saving ? 'Saving…' : isNew ? 'Create item' : 'Save changes'}
          </button>
        </footer>
      </aside>
    </div>
  );
}

function requestClosePanel() {
  const { panel, dismissPanel } = useItemStore.getState();
  if (
    panel &&
    isDirty(panel) &&
    !window.confirm('Discard your unsaved changes?')
  )
    return;
  dismissPanel();
}
