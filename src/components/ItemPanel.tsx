import { useEffect, useRef } from 'react';
import { STATUSES, type ItemInput, type ItemStatus } from '../models/item';
import { isDirty } from '../utils/item';
import { formatTimestamp } from '../utils/formatters';
import { ChevronIcon, CloseIcon } from '../assets/Icons';
import { useItemStore } from '../stores/item';

import BaseButton from './base/BaseButton';
import DateField from './base/DateField';
import TitleInput from './base/TitleInput';
import MarkdownInput from './base/MarkdownInput';
import SelectField from './base/SelectField';
import './item-panel.css';
import { useI18n, translate } from '../i18n';

export default function ItemPanel() {
  const { t, language } = useI18n();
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
            <span>{isNew ? t('New item') : `${t(item?.type ?? '')} ${t('item')}`}</span>
            <ChevronIcon />
            <span>{t(input.status)}</span>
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
        <div className="panel-scroll">
          <div className="panel-title-block">
          <span className="panel-type-label">{t(input.type)}</span>
            <TitleInput
              id={titleId}
              value={input.title}
              onChange={(value) => update({ title: value })}
              placeholder={t('Item title')}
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
                {t('Status')}
              </label>
              <SelectField
                id="item-status"
                wrapperClassName="panel-select-wrap"
                value={input.status}
                onChange={(event) => update({ status: event.target.value as ItemStatus })}
              >
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>{t(status)}</option>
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
              <div className="system-fields">
                <div>
                  <span>{t('Created')}</span>
                  <time>
                    {item ? formatTimestamp(item.createdAt, language) : t('Set when saved')}
                  </time>
                </div>
                <div>
                  <span>{t('Updated')}</span>
                  <time>
                    {item ? formatTimestamp(item.updatedAt, language) : t('Set when saved')}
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
            {t('Cancel')}
          </button>
          <button
            type="button"
            className="button button-primary"
            onClick={() => void savePanel()}
            disabled={saving || titleInvalid}
          >
            {saving ? t('Saving…') : isNew ? t('Create item') : t('Save changes')}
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
    !window.confirm(translate(document.documentElement.lang === 'pt-BR' || document.documentElement.lang === 'es' ? document.documentElement.lang : 'en', 'Discard your unsaved changes?'))
  )
    return;
  dismissPanel();
}
