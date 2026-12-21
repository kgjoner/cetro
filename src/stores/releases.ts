import { create } from 'zustand';
import { check, type DownloadEvent } from '@tauri-apps/plugin-updater';
import { invoke } from '../utils/invoke';
import packageInfo from '../../package.json';

export type ReleaseKind = 'patch' | 'minor' | 'major';
export type AvailableRelease = { version: string; kind: ReleaseKind; notes: string; url: string };
type ReleaseInfo = { currentVersion: string; available: AvailableRelease | null };
export type UpdatePhase = 'idle' | 'preparing' | 'downloading' | 'installing' | 'error';

type ReleaseState = {
  currentVersion: string;
  available: AvailableRelease | null;
  checking: boolean;
  result: 'idle' | 'current' | 'available' | 'error';
  check: () => Promise<void>;
  open: (version: string) => Promise<void>;
  openError: boolean;
  updatePhase: UpdatePhase;
  downloadProgress: number | null;
  updateError: boolean;
  install: () => Promise<void>;
};

export const useReleaseStore = create<ReleaseState>((set, get) => ({
  currentVersion: packageInfo.version,
  available: null,
  checking: false,
  result: 'idle',
  openError: false,
  updatePhase: 'idle',
  downloadProgress: null,
  updateError: false,
  check: async () => {
    if (get().checking) return;
    set({ checking: true });
    try {
      const info = await invoke<ReleaseInfo>('check_release');
      set({ currentVersion: info.currentVersion, available: info.available,
        result: info.available ? 'available' : 'current' });
    } catch {
      // Keep a previously discovered release available during an offline check.
      set({ result: 'error' });
    } finally {
      set({ checking: false });
    }
  },
  open: async (version) => {
    set({ openError: false });
    try {
      await invoke('open_release', { version });
    } catch {
      set({ openError: true });
    }
  },
  install: async () => {
    if (get().updatePhase !== 'idle' && get().updatePhase !== 'error') return;
    set({ updatePhase: 'preparing', downloadProgress: null, updateError: false });
    let releaseUpdate: Awaited<ReturnType<typeof check>> = null;
    let downloaded = 0;
    let contentLength = 0;
    const handleEvent = (event: DownloadEvent) => {
      if (event.event === 'Started') {
        contentLength = event.data.contentLength ?? 0;
        set({ updatePhase: 'downloading', downloadProgress: contentLength ? 0 : null });
      } else if (event.event === 'Progress') {
        downloaded += event.data.chunkLength;
        set({
          updatePhase: 'downloading',
          downloadProgress: contentLength ? Math.min(100, (downloaded / contentLength) * 100) : null,
        });
      } else {
        set({ updatePhase: 'installing', downloadProgress: 100 });
      }
    };
    try {
      releaseUpdate = await check();
      if (!releaseUpdate) {
        throw new Error('The signed update manifest does not contain a compatible release.');
      }
      await releaseUpdate.downloadAndInstall(handleEvent);
      await invoke('restart_app');
    } catch (error) {
      console.error('Could not install update.', error);
      if (releaseUpdate) {
        try {
          await releaseUpdate.close();
        } catch (closeError) {
          console.error('Could not release update resources.', closeError);
        }
      }
      set({ updatePhase: 'error', updateError: true });
    }
  },
}));
