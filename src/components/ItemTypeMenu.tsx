import { useEffect, useRef, useState } from 'react';
import { MoreIcon } from '../assets/Icons';
import { ITEM_TYPES, WORKFLOWS, type ItemType } from '../models/item';
import { useItemStore } from '../stores/item';
import { useI18n } from '../i18n';
import SelectField from './base/SelectField';

export default function ItemTypeMenu() {
  const { t } = useI18n();
  const panel = useItemStore((state) => state.panel);
  const allItems = useItemStore((state) => state.allItems);
  const saving = useItemStore((state) => state.saving);
  const changeType = useItemStore((state) => state.changeType);
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selected, setSelected] = useState<ItemType>('Task');
  const [failed, setFailed] = useState(false);
  const error = useItemStore((state) => state.loadError);
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (modalOpen && dialog && !dialog.open) dialog.showModal();
    if (!modalOpen && dialog?.open) dialog.close();
  }, [modalOpen]);

  if (!panel) return null;
  const parent = allItems.find((item) => item.id === panel.input.parentId);
  const savedParent = panel.kind === 'edit'
    ? allItems.find((item) => item.id === panel.item.parentId)
    : undefined;
  const children = panel.kind === 'edit'
    ? allItems.filter((item) => item.parentId === panel.item.id)
    : [];
  const allowed = ITEM_TYPES.filter((_, index) =>
    (!parent || index > ITEM_TYPES.indexOf(parent.type)) &&
    (!savedParent || index > ITEM_TYPES.indexOf(savedParent.type)) &&
    children.every((child) => index < ITEM_TYPES.indexOf(child.type)),
  );
  const closeModal = () => {
    setModalOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <div className="relative shrink-0" ref={menuRef}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={t('Item actions')}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        className="flex p-2 size-8 items-center justify-center rounded-md text-muted hover:bg-surface-low hover:text-font rotate-90"
        onClick={() => setMenuOpen(!menuOpen)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && menuOpen) {
            event.stopPropagation();
            setMenuOpen(false);
          }
        }}
      >
        <MoreIcon />
      </button>
      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 z-10 mt-1 min-w-40 rounded-md border border-border bg-surface p-1 shadow-lg"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              setMenuOpen(false);
              buttonRef.current?.focus();
            }
          }}
        >
          <button
            autoFocus
            type="button"
            role="menuitem"
            className="w-full rounded px-3 py-2 text-left text-label hover:bg-surface-low"
            onClick={() => {
              setFailed(false);
              setSelected(panel.input.type);
              setMenuOpen(false);
              setModalOpen(true);
            }}
          >
            {t('Change type')}
          </button>
        </div>
      )}
      <dialog
        ref={dialogRef}
        aria-labelledby="change-type-title"
        className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-xl border border-border bg-canvas p-6 text-font shadow-xl backdrop:bg-black/35"
        onCancel={(event) => {
          event.preventDefault();
          event.stopPropagation();
          closeModal();
        }}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <h2 id="change-type-title" className="mb-4 text-page font-semibold font-cetro uppercase">{t('Change type')}</h2>
        <label htmlFor="change-item-type" className="mb-2 block text-label">{t('Type')}</label>
        <SelectField
          id="change-item-type"
          wrapperClassName="min-h-11 w-full"
          value={selected}
          onChange={(event) => setSelected(event.target.value as ItemType)}
        >
          {allowed.map((type) => <option key={type} value={type}>{t(type)}</option>)}
        </SelectField>
        {!WORKFLOWS[selected].includes(panel.kind === 'edit' ? panel.item.status : panel.input.status) && (
          <p className="mt-3 text-label text-muted">{t('Changing type will reset the status to Backlog.')}</p>
        )}
        {failed && <p role="alert" className="mt-3 text-label text-muted">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="rounded-md border border-border px-3 py-2" onClick={closeModal}>{t('Cancel')}</button>
          <button
            type="button"
            disabled={saving || !allowed.includes(selected) || selected === panel.input.type}
            className="rounded-md bg-action px-3 py-2 text-white disabled:opacity-55"
            onClick={async () => {
              if (await changeType(selected)) closeModal();
              else setFailed(true);
            }}
          >
            {t('OK')}
          </button>
        </div>
      </dialog>
    </div>
  );
}
