import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import {
  EMPTY_ITEM,
  type Item,
  type ItemInput,
  type ItemStatus,
  type ItemType,
} from '../models/item';
import { byCreation, itemToInput } from '../utils/item';
import type { PanelState } from '../models/ui-types';
import { errorText } from '../utils/formatters';

type ItemState = {
  activeType: ItemType;
  items: Item[];
  itemsType: ItemType | null;
  loading: boolean;
  loadError: string | null;
  draggedId: number | null;
  panel: PanelState | null;
  saving: boolean;
  setActiveType: (type: ItemType) => void;
  loadItems: (type: ItemType) => Promise<void>;
  openCreate: () => void;
  openItem: (id: number) => void;
  updatePanel: (patch: Partial<ItemInput>) => void;
  dismissPanel: () => void;
  savePanel: () => Promise<void>;
  moveItem: (id: number, status: ItemStatus) => Promise<void>;
  setDraggedId: (id: number | null) => void;
  dismissError: () => void;
};

let loadRequest = 0;
let panelSession = 0;

export const useItemStore = create<ItemState>((set, get) => ({
  activeType: 'Task',
  items: [],
  itemsType: null,
  loading: true,
  loadError: null,
  draggedId: null,
  panel: null,
  saving: false,

  setActiveType: (type) =>
    set({ activeType: type, loading: true, loadError: null }),

  loadItems: async (type) => {
    const request = ++loadRequest;
    set({ loading: true, loadError: null });
    try {
      const items = await invoke<Item[]>('list_items', { itemType: type });
      if (request === loadRequest && get().activeType === type)
        set({ items: items.sort(byCreation), itemsType: type });
    } catch (error) {
      if (request === loadRequest && get().activeType === type)
        set({ loadError: errorText(error) });
    } finally {
      if (request === loadRequest && get().activeType === type)
        set({ loading: false });
    }
  },

  openCreate: () => {
    panelSession += 1;
    set({ panel: { kind: 'create', input: EMPTY_ITEM(get().activeType) } });
  },

  openItem: (id) => {
    const item = get().items.find((candidate) => candidate.id === id);
    if (!item) return;
    panelSession += 1;
    set({ panel: { kind: 'edit', item, input: itemToInput(item) } });
  },

  updatePanel: (patch) =>
    set((state) =>
      state.panel
        ? {
            panel: {
              ...state.panel,
              input: { ...state.panel.input, ...patch },
            } as PanelState,
          }
        : state,
    ),

  dismissPanel: () => {
    panelSession += 1;
    set({ panel: null });
  },

  savePanel: async () => {
    const snapshot = get().panel;
    if (!snapshot || get().saving) return;
    const title = snapshot.input.title.trim();
    if (!title) return;
    const session = panelSession;
    const submittedInput = { ...snapshot.input, title };
    set({ saving: true, loadError: null });
    try {
      const saved =
        snapshot.kind === 'create'
          ? await invoke<Item>('create_item', { input: submittedInput })
          : await invoke<Item>('update_item', {
              id: snapshot.item.id,
              input: submittedInput,
            });

      if (get().activeType === saved.type) {
        set((state) => ({
          items: (snapshot.kind === 'create'
            ? [...state.items, saved]
            : state.items.map((item) => (item.id === saved.id ? saved : item))
          ).sort(byCreation),
        }));
      }

      if (session === panelSession) {
        set((state) => {
          const current = state.panel;
          if (!current) return state;
          const editedDuringSave =
            JSON.stringify(current.input) !== JSON.stringify(snapshot.input);
          return {
            panel: {
              kind: 'edit',
              item: saved,
              input: editedDuringSave ? current.input : itemToInput(saved),
            },
          };
        });
      }
    } catch (error) {
      set({ loadError: `Could not save item: ${errorText(error)}` });
    } finally {
      set({ saving: false });
    }
  },

  moveItem: async (id, status) => {
    const original = get().items.find((item) => item.id === id);
    if (!original || original.status === status) return;
    set((state) => ({
      items: state.items.map((item) =>
        item.id === id ? { ...item, status } : item,
      ),
      panel:
        state.panel?.kind === 'edit' && state.panel.item.id === id
          ? {
              ...state.panel,
              item: { ...state.panel.item, status },
              input:
                state.panel.input.status === original.status
                  ? { ...state.panel.input, status }
                  : state.panel.input,
            }
          : state.panel,
    }));
    try {
      const updated = await invoke<Item>('update_item', {
        id,
        input: { ...itemToInput(original), status },
      });
      set((state) => ({
        items: state.items
          .map((item) => (item.id === id ? updated : item))
          .sort(byCreation),
        panel:
          state.panel?.kind === 'edit' && state.panel.item.id === id
            ? {
                ...state.panel,
                item: updated,
                input:
                  state.panel.input.status === status
                    ? { ...state.panel.input, status: updated.status }
                    : state.panel.input,
              }
            : state.panel,
      }));
    } catch (error) {
      set((state) => ({
        items: state.items.map((item) =>
          item.id === id && item.status === status ? original : item,
        ),
        panel:
          state.panel?.kind === 'edit' && state.panel.item.id === id
            ? {
                ...state.panel,
                item: original,
                input:
                  state.panel.input.status === status
                    ? { ...state.panel.input, status: original.status }
                    : state.panel.input,
              }
            : state.panel,
        loadError: `Could not change status: ${errorText(error)}`,
      }));
    }
  },

  setDraggedId: (id) => set({ draggedId: id }),
  dismissError: () => set({ loadError: null }),
}));
