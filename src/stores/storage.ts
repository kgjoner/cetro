import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { errorText } from '../utils/formatters';

export type StorageInfo = {
  dataDir: string;
  backupDir: string | null;
  lastBackup: number | null;
  backupError: string | null;
};

type StorageState = {
  info: StorageInfo | null;
  error: string | null;
  busy: boolean;
  refresh: () => Promise<void>;
  probe: (path: string) => Promise<boolean | null>;
  changeData: (path: string, mode: 'load' | 'migrate' | 'new') => Promise<boolean>;
  changeBackup: (path: string | null) => Promise<boolean>;
};

export const useStorageStore = create<StorageState>((set, get) => ({
  info: null,
  error: null,
  busy: false,
  refresh: async () => {
    try {
      const info = await invoke<StorageInfo>('get_storage_info');
      set({ info });
    } catch (error) {
      set({ error: errorText(error) });
    }
  },
  probe: async (path) => {
    set({ busy: true, error: null });
    try {
      return await invoke<boolean>('probe_data_directory', { path });
    } catch (error) {
      set({ error: errorText(error) });
      return null;
    } finally {
      set({ busy: false });
    }
  },
  changeData: async (path, mode) => {
    set({ busy: true, error: null });
    try {
      await invoke('set_data_directory', { path, mode });
      await get().refresh();
      return true;
    } catch (error) {
      set({ error: errorText(error) });
      return false;
    } finally {
      set({ busy: false });
    }
  },
  changeBackup: async (path) => {
    set({ busy: true, error: null });
    try {
      await invoke('set_backup_directory', { path });
      await get().refresh();
      return true;
    } catch (error) {
      set({ error: errorText(error) });
      return false;
    } finally {
      set({ busy: false });
    }
  },
}));
