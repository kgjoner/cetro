import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { useItemStore } from '../stores/item';
import type { Tag } from '../models/item';
import TagPill from './TagPill';
import { PlusIcon } from '../assets/Icons';
import BaseButton from './base/BaseButton';

type Props = {
  mode?: 'item' | 'settings';
};

export default function TagPicker({ mode = 'item' }: Props) {
  const { t } = useI18n();
  const settings = mode === 'settings';
  const panel = useItemStore((state) => state.panel);
  const tags = useItemStore((state) => state.tags);
  // const tagsLoading = useItemStore((state) => state.tagsLoading);
  const loadTags = useItemStore((state) => state.loadTags);
  const createTag = useItemStore((state) => state.createTag);
  const toggleTag = useItemStore((state) => state.toggleTag);
  const updateTag = useItemStore((state) => state.updateTag);
  const removeTag = useItemStore((state) => state.removeTag);
  // const restoreTag = useItemStore((state) => state.restoreTag);
  const [addOpen, setAddOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [removeId, setRemoveId] = useState<number | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeScope, setRemoveScope] = useState<'keep' | 'active' | 'canceled'>('keep');
  const inputRef = useRef<HTMLInputElement>(null);
  const removeDialogRef = useRef<HTMLDialogElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void loadTags();
  }, [loadTags]);
  useEffect(() => {
    if (addOpen) inputRef.current?.focus();
  }, [addOpen]);
  useEffect(() => {
    if (removeId !== null && !removeDialogRef.current?.open)
      removeDialogRef.current?.showModal();
  }, [removeId]);
  useEffect(() => {
    if (editingId === null) return;
    const outside = (event: PointerEvent) => {
      if (editorRef.current && !editorRef.current.contains(event.target as Node))
        closeEditor();
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [editingId]);

  const attached = useMemo(() => {
    if (settings) return tags.filter((tag) => tag.removedAt === null);
    if (!panel) return [];
    const byId = new Map(tags.map((tag) => [tag.id, tag]));
    if (panel.kind === 'edit') {
      for (const tag of panel.item.tags ?? []) byId.set(tag.id, tag);
    }
    return (panel.input.tagIds ?? [])
      .map((id) => byId.get(id))
      .filter((tag): tag is Tag => tag !== undefined);
  }, [panel, settings, tags]);

  const attachedIds = new Set(
    settings ? [] : (panel?.input.tagIds ?? []),
  );
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const suggestions = tags.filter(
    (tag) =>
      tag.removedAt === null &&
      !attachedIds.has(tag.id) &&
      tag.name.toLocaleLowerCase().includes(normalizedQuery),
  );
  // const removedTags = settings
  //   ? tags.filter((tag) => tag.removedAt !== null)
  //   : [];
  const removeTagSelected = tags.find((tag) => tag.id === removeId) ?? null;

  function openEditor(tag: Tag) {
    setEditingId(tag.id);
    setEditName(tag.name);
    setEditColor(tag.color);
  }

  function closeEditor() {
    setEditingId(null);
    setEditName('');
    setEditColor(null);
  }

  function closeRemoveDialog() {
    removeDialogRef.current?.close();
    setRemoveId(null);
    setRemoveScope('keep');
  }

  async function createInline() {
    const name = query.trim();
    if (!name || creating) return;
    setCreating(true);
    const workItemId =
      !settings && panel?.kind === 'edit' ? panel.item.id : null;
    const tag = await createTag(name, null, workItemId);
    setCreating(false);
    if (tag) {
      setAddOpen(false);
      setQuery('');
      if (settings) openEditor(tag);
    }
  }

  async function selectTag(tag: Tag) {
    if (settings) {
      openEditor(tag);
    } else {
      await toggleTag(tag);
    }
    setAddOpen(false);
    setQuery('');
  }

  async function saveEditor(tag: Tag) {
    const name = editName.trim();
    if (!name || saving) return;
    setSaving(true);
    const saved = await updateTag(tag.id, name, editColor);
    setSaving(false);
    if (saved) closeEditor();
  }

  async function confirmRemove() {
    if (!removeTagSelected || removing) return;
    setRemoving(true);
    const removed = await removeTag(removeTagSelected.id, removeScope);
    setRemoving(false);
    if (removed) closeRemoveDialog();
  }

  return (
    <div className={settings ? 'min-h-8' : 'mt-3 min-h-8'}>
      {attached.length === 0 && !addOpen && (
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-dashed border-border px-3 text-caption text-muted hover:border-focus hover:text-focus"
        >
          <PlusIcon />
          {t('Add tag')}
        </button>
      )}

      {attached.length > 0 && !addOpen && (
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {attached.map((tag) => (
            <div key={tag.id} className="relative">
              <TagPill
                tag={tag}
                onEdit={() => openEditor(tag)}
                onRemove={
                  settings
                    ? () => setRemoveId(tag.id)
                    : () => void toggleTag(tag)
                }
                removeAction={settings ? 'remove' : 'detach'}
              />
              {editingId === tag.id && (
                <div
                  ref={editorRef}
                  className="absolute left-0 top-[calc(100%+0.375rem)] z-40 w-[15.5rem] rounded-lg border border-border bg-surface-sunken p-3 shadow-lg"
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault();
                      closeEditor();
                    }
                  }}
                >
                  <label className="grid gap-1 text-caption text-muted" htmlFor={`tag-edit-name-${tag.id}`}>
                    {t('Tag name')}
                    <input
                      id={`tag-edit-name-${tag.id}`}
                      value={editName}
                      onChange={(event) => setEditName(event.target.value)}
                      className="rounded-md border border-border bg-surface px-2.5 py-2 text-label text-font"
                      autoFocus
                    />
                  </label>
                  <label
                    htmlFor={`tag-edit-color-${tag.id}`}
                    className="mt-3 flex items-center justify-between gap-3 text-caption text-muted"
                  >
                    {t('Color')}
                    <span className="flex items-center gap-2">
                      <input
                        id={`tag-edit-color-${tag.id}`}
                        type="color"
                        value={editColor ?? '#777777'}
                        onChange={(event) => setEditColor(event.target.value)}
                        className="size-8 cursor-pointer rounded border border-border bg-transparent p-0.5"
                      />
                      {editColor && (
                        <button
                          type="button"
                          className="text-caption text-action hover:underline"
                          onClick={() => setEditColor(null)}
                        >
                          {t('Clear')}
                        </button>
                      )}
                    </span>
                  </label>
                  <button
                    type="button"
                    disabled={!editName.trim() || saving}
                    onClick={() => void saveEditor(tag)}
                    className="mt-3 w-full rounded-md bg-action px-3 py-2 text-label text-white hover:bg-action-hover disabled:cursor-not-allowed disabled:opacity-55"
                  >
                    {saving ? t('Saving…') : t('Save')}
                  </button>
                </div>
              )}
            </div>
          ))}
          <BaseButton
            type="button"
            onClick={() => setAddOpen(true)}
            aria-label={t('Add tag')}
            title={t('Add tag')}
            iconOnly
          >
            <PlusIcon />
          </BaseButton>
        </div>
      )}

      {addOpen && (
        <div className="relative w-full max-w-[22rem]">
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-haspopup="listbox"
            aria-expanded="true"
            aria-label={t('Search or create tags')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                setAddOpen(false);
                setQuery('');
              } else if (event.key === 'Enter') {
                event.preventDefault();
                if (suggestions.length === 0) void createInline();
              }
            }}
            onBlur={(event) => {
              if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node | null)) {
                setAddOpen(false);
                setQuery('');
              }
            }}
            placeholder={t(settings ? 'Search or create tags…' : 'Search or create tags…')}
            className="h-9 w-full rounded-md border border-focus bg-surface-sunken px-3 text-label"
          />
          <div
            role="listbox"
            aria-label={t('Available tags')}
            className="absolute left-0 top-[calc(100%+0.25rem)] z-40 max-h-52 w-full overflow-auto rounded-md border border-border bg-surface-sunken p-1 shadow-lg"
          >
            <button
              type="button"
              role="option"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => void createInline()}
              disabled={!query.trim() || creating}
              className="flex min-h-9 w-full items-center gap-2 rounded px-2.5 text-left text-label text-focus hover:bg-surface-low disabled:cursor-not-allowed disabled:opacity-55"
            >
              <span className="size-4"><PlusIcon /></span>
              {query.trim()
                ? t('Create "{name}"', { name: query.trim() })
                : t('Type a fresh name to create a new tag')}
            </button>
            {suggestions.map((tag) => (
              <button
                key={tag.id}
                type="button"
                role="option"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => void selectTag(tag)}
                className="flex min-h-9 w-full items-center rounded px-2 text-left hover:bg-surface-low"
              >
                <TagPill tag={tag} />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* {settings && !tagsLoading && removedTags.length > 0 && (
        <details className="mt-4 rounded-lg border border-border p-4">
          <summary className="cursor-pointer text-label font-medium">
            {t('Removed tags')} <span className="text-muted">({removedTags.length})</span>
          </summary>
          <div className="mt-3 flex flex-wrap gap-2">
            {removedTags.map((tag) => (
              <div
                key={tag.id}
                className="flex items-center gap-1 rounded-full border border-border bg-surface-low p-1 pl-2"
              >
                <TagPill tag={tag} />
                <BaseButton
                  type="button"
                  variant="neutral"
                  onClick={() => void restoreTag(tag.id)}
                  className="min-h-7 px-2 text-caption"
                >
                  {t('Restore')}
                </BaseButton>
              </div>
            ))}
          </div>
        </details>
      )} */}

      {settings && (
        <dialog
          ref={removeDialogRef}
          onCancel={(event) => {
            event.preventDefault();
            closeRemoveDialog();
          }}
          onClose={() => setRemoveId(null)}
          aria-labelledby="remove-tag-title"
          className="m-auto max-w-md rounded-xl border border-border bg-surface p-6 text-font backdrop:bg-black/40"
        >
          {removeTagSelected && (
            <>
              <h3 id="remove-tag-title" className="text-title">
                {t('Remove tag "{name}"?', { name: removeTagSelected.name })}
              </h3>
              <p className="mt-3 text-label text-muted">
                {t('{count} finished items (Done or Canceled) will keep this tag to preserve history.', {
                  count: removeTagSelected.finishedItemCount,
                })}
              </p>
              <fieldset className="mt-5 grid gap-2">
                <legend className="sr-only">{t('Removal option')}</legend>
                {([
                  ['keep', 'Keep tag on active work items'],
                  ['active', 'Remove from all active work items'],
                  // ['canceled', 'Remove from Canceled work items'],
                ] as const).map(([value, label]) => (
                  <label
                    key={value}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-label ${
                      removeScope === value ? 'border-focus bg-focus-soft/40' : 'border-border'
                    }`}
                  >
                    <input
                      type="radio"
                      name="tag-remove-scope"
                      value={value}
                      checked={removeScope === value}
                      onChange={() => setRemoveScope(value)}
                      className="mt-0.5"
                    />
                    <span>{t(label)}</span>
                  </label>
                ))}
              </fieldset>
              <div className="mt-6 flex justify-end gap-2">
                <BaseButton type="button" variant="neutral" onClick={closeRemoveDialog}>
                  {t('Cancel')}
                </BaseButton>
                <BaseButton
                  type="button"
                  variant="primary"
                  disabled={removing}
                  onClick={() => void confirmRemove()}
                >
                  {removing ? t('Removing…') : t('Remove tag')}
                </BaseButton>
              </div>
            </>
          )}
        </dialog>
      )}
    </div>
  );
}
