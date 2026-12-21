import { useEffect, useRef, useState } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-dialog';
import { errorText } from '../utils/formatters';
import { useStorageStore } from '../stores/storage';
import { useI18n } from '../i18n';
import BaseButton from './base/BaseButton';
import FolderPicker from './FolderPicker';
import PathPreview from './PathPreview';

type FolderKind = 'data' | 'backup';

export default function DataSettings() {
  const { t } = useI18n();
  const { info, error, busy, probe, changeData, changeBackup } =
    useStorageStore();
  const [choice, setChoice] = useState<{
    path: string;
    exists: boolean;
  } | null>(null);
  const [picker, setPicker] = useState<FolderKind | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (choice && !dialog.current?.open) dialog.current?.showModal();
  }, [choice]);

  async function selectPath(kind: FolderKind, path: string) {
    if (kind === 'backup') {
      if (path !== info?.backupDir) await changeBackup(path);
      return;
    }
    if (path === info?.dataDir) return;
    const exists = await probe(path);
    if (exists !== null) setChoice({ path, exists });
  }

  async function browse(kind: FolderKind) {
    if (!isTauri()) {
      setPicker(kind);
      return;
    }
    setDialogError(null);
    setOpening(true);
    try {
      const path = await open({
        directory: true,
        multiple: false,
        defaultPath: (kind === 'data' ? info?.dataDir : info?.backupDir) || info?.dataDir,
      });
      if (path) await selectPath(kind, path);
    } catch (error) {
      setDialogError(errorText(error));
    } finally {
      setOpening(false);
    }
  }

  async function apply(mode: 'load' | 'migrate' | 'new') {
    if (!choice) return;
    if (await changeData(choice.path, mode)) {
      setChoice(null);
      dialog.current?.close();
      // Discard cached items and reload every view from the selected database.
      window.location.reload();
    } else {
      dialog.current?.close();
      setChoice(null);
    }
  }

  return (
    <section className="mb-8 max-w-[45rem]">
      <h2 className="font-semibold">{t('Data storage')}</h2>
      <hr className="my-4 border-border" />
      <section
        id="data"
        className="rounded-lg border border-border bg-surface-low px-5"
      >
        {(
          [
            {
              kind: 'data',
              title: 'Data folder',
              description: 'Choose where Cetro stores your database.',
              path: info?.dataDir,
            },
            {
              kind: 'backup',
              title: 'Backup folder',
              description:
                'Optional. Cetro keeps the five most recent automatic backups.',
              path: info?.backupDir,
            },
          ] as const
        ).map(({ kind, title, description, path }) => (
          <div
            key={kind}
            className="flex items-center gap-4 py-5 first:border-b first:border-border max-[40rem]:flex-wrap"
          >
            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-label">{t(title)}</h3>
              <p className="mt-1 text-label text-muted">{t(description)}</p>
            </div>
            <div className="flex min-w-0 max-w-[45%] items-center gap-3 max-[40rem]:max-w-full">
              {path ? (
                <PathPreview path={path} />
              ) : (
                <span className="text-caption text-muted">
                  {kind === 'backup' ? t('No backup folder selected') : '—'}
                </span>
              )}
              <BaseButton
                type="button"
                variant="neutral"
                className="shrink-0"
                disabled={busy || opening || !info}
                aria-label={t('Change {folder}', { folder: t(title) })}
                onClick={() => void browse(kind)}
              >
                {t('Change')}
              </BaseButton>
              {kind === 'backup' && path && isTauri() && (
                <BaseButton
                  type="button"
                  variant="neutral"
                  disabled={busy || opening}
                  onClick={() => void changeBackup(null)}
                >
                  {t('Disable backups')}
                </BaseButton>
              )}
            </div>
          </div>
        ))}
        {dialogError && (
          <p role="alert" className="pb-4 text-label text-danger">{dialogError}</p>
        )}
        {error && (
          <p role="alert" className="pb-4 text-label text-danger">
            {error}
          </p>
        )}
        {picker && (
          <FolderPicker
            initialPath={
              (picker === 'data' ? info?.dataDir : info?.backupDir) ||
              info?.dataDir ||
              ''
            }
            onSelect={(path) => {
              void selectPath(picker, path);
            }}
            onDisable={
              picker === 'backup' && info?.backupDir
                ? () => {
                    void changeBackup(null);
                  }
                : undefined
            }
            onClose={() => setPicker(null)}
          />
        )}
        <dialog
          ref={dialog}
          onClose={() => setChoice(null)}
          className="m-auto max-w-md rounded-lg border border-border bg-surface p-6 text-font backdrop:bg-black/40"
          aria-labelledby="storage-choice-title"
        >
          <h3 id="storage-choice-title" className="font-semibold">
            {t('Change data folder')}
          </h3>
          <p className="my-3 text-label text-muted">
            {choice?.exists
              ? t(
                  'This folder already contains a Cetro database. Load it to continue.',
                )
              : t(
                  'Choose whether to copy your current data or start with an empty database.',
                )}
          </p>
          <p className="mb-4 break-all text-label">{choice?.path}</p>
          {choice && !choice.exists && (
            <p className="mb-4 text-label text-muted">
              {t(
                'If you start a new database, your current one will stay in its folder. You can point the data folder back to it anytime and pick up where you left off.',
              )}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <BaseButton
              variant="neutral"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              {t('Cancel')}
            </BaseButton>
            {choice?.exists ? (
              <BaseButton
                variant="primary"
                disabled={busy}
                onClick={() => void apply('load')}
              >
                {t('Load database')}
              </BaseButton>
            ) : (
              <>
                <BaseButton
                  variant="neutral"
                  disabled={busy}
                  onClick={() => void apply('new')}
                >
                  {t('Start new database')}
                </BaseButton>
                <BaseButton
                  variant="primary"
                  disabled={busy}
                  onClick={() => void apply('migrate')}
                >
                  {t('Migrate data')}
                </BaseButton>
              </>
            )}
          </div>
        </dialog>
      </section>
    </section>
  );
}
