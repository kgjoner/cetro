import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useI18n } from '../i18n';
import { errorText } from '../utils/formatters';
import BaseButton from './base/BaseButton';

type Listing = {
  path: string;
  parent: string | null;
  folders: { path: string; name: string }[];
};

export default function FolderPicker({
  initialPath,
  onSelect,
  onClose,
  onDisable,
}: {
  initialPath: string;
  onSelect: (path: string) => void;
  onClose: () => void;
  onDisable?: () => void;
}) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [path, setPath] = useState(initialPath);
  const [listing, setListing] = useState<Listing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);

  async function navigate(next: string) {
    const id = ++request.current;
    setError(null);
    try {
      const result = await invoke<Listing>('list_folders', { path: next });
      if (id === request.current) {
        setListing(result);
        setPath(result.path);
      }
    } catch (error) {
      if (id === request.current) {
        setListing(null);
        setError(errorText(error));
      }
    }
  }

  useEffect(() => {
    dialog.current?.showModal();
    void navigate(initialPath);
    return () => {
      request.current++;
    };
  }, [initialPath]);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="folder-picker-title"
      className="m-auto w-[min(36rem,90vw)] rounded-lg border border-border bg-surface p-6 text-font backdrop:bg-black/40"
    >
      <h3 id="folder-picker-title" className="font-semibold">
        {t('Select folder')}
      </h3>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void navigate(path);
        }}
        className="my-3 flex gap-2"
      >
        <input
          aria-label={t('Folder path')}
          value={path}
          onChange={(event) => setPath(event.target.value)}
          className="min-w-0 flex-1 rounded-md border border-border bg-surface px-3 py-2"
        />
        <BaseButton variant="secondary">{t('Go')}</BaseButton>
      </form>
      <div className="max-h-64 overflow-auto rounded-md border border-border p-2">
        {listing?.parent && (
          <button
            type="button"
            className="block w-full rounded p-2 text-left hover:bg-surface-low"
            onClick={() => void navigate(listing.parent!)}
          >
            {t('Parent folder')}
          </button>
        )}
        {listing?.folders.map((folder) => (
          <button
            key={folder.path}
            type="button"
            className="block w-full break-all rounded p-2 text-left hover:bg-surface-low"
            onClick={() => void navigate(folder.path)}
          >
            {folder.name}
          </button>
        ))}
        {listing && !listing.folders.length && (
          <p className="p-2 text-label text-muted">{t('No subfolders')}</p>
        )}
        {error && (
          <p role="alert" className="p-2 text-label">
            {error}
          </p>
        )}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        {onDisable && (
          <BaseButton
            variant="secondary"
            className="mr-auto"
            onClick={() => {
              onDisable();
              dialog.current?.close();
            }}
          >
            {t('Disable backups')}
          </BaseButton>
        )}
        <BaseButton variant="secondary" onClick={() => dialog.current?.close()}>
          {t('Cancel')}
        </BaseButton>
        <BaseButton
          variant="primary"
          disabled={!listing || path !== listing.path}
          onClick={() => {
            if (listing) {
              onSelect(listing.path);
              dialog.current?.close();
            }
          }}
        >
          {t('Select folder')}
        </BaseButton>
      </div>
    </dialog>
  );
}
