import { create } from 'zustand';
import { invoke } from '../utils/invoke';
import {
  EMPTY_ITEM,
  type Item,
  type ItemDetails,
  type ItemPage,
  type ItemInput,
  type ItemStatus,
  type ItemType,
  type Tag,
} from '../models/item';
import { ITEM_TYPES, WORKFLOWS } from '../models/item';
import {
  byCreation,
  inputsEqual,
  itemToInput,
  parentChainHasInactiveStatus,
} from '../utils/item';
import type { PanelState } from '../models/ui-types';
import { errorText } from '../utils/formatters';

type ItemState = {
  completedItems: Item[];
  retentionPeriod: string;
  activeType: ItemType;
  items: Item[];
  allItems: Item[];
  itemDetailsById: Record<number, ItemDetails>;
  itemsType: ItemType | null;
  tags: Tag[];
  tagsLoading: boolean;
  loading: boolean;
  loadError: string | null;
  draggedId: number | null;
  panel: PanelState | null;
  panelHistory: PanelState[];
  saving: boolean;
  setActiveType: (type: ItemType) => void;
  loadItems: (type: ItemType) => Promise<void>;
  loadAllItems: (exceptType?: ItemType) => Promise<void>;
  loadItemDetails: (id: number) => Promise<void>;
  searchItems: (query: string, itemType?: ItemType) => Promise<Item[]>;
  loadCompletedItems: (filters?: { query?: string; type?: string }) => Promise<void>;
  loadRetentionPeriod: () => Promise<void>;
  setRetentionPeriod: (period: string) => Promise<void>;
  loadTags: (force?: boolean) => Promise<void>;
  createTag: (name: string, color: string | null, workItemId?: number | null) => Promise<Tag | null>;
  toggleTag: (tag: Tag) => Promise<void>;
  updateTag: (id: number, name: string, color: string | null) => Promise<boolean>;
  removeTag: (id: number, scope: 'keep' | 'active' | 'canceled') => Promise<boolean>;
  restoreTag: (id: number) => Promise<boolean>;
  openCreate: (parentId?: number | null, title?: string) => void;
  openItem: (id: number) => void;
  backPanel: () => void;
  updatePanel: (patch: Partial<ItemInput>) => void;
  dismissPanel: () => void;
  savePanel: () => Promise<void>;
  changeType: (type: ItemType) => Promise<boolean>;
  moveItem: (id: number, status: ItemStatus) => Promise<void>;
  setDraggedId: (id: number | null) => void;
  dismissError: () => void;
  parentChanges: ParentChange[];
  applyParentChanges: (saved: SavedItem) => void;
  dismissParentChanges: () => void;
  hiddenParentNotice: boolean;
  dismissHiddenParentNotice: () => void;
  childAttachToast: ChildAttachToast | null;
  dismissChildAttachToast: () => void;
  restoredTagToast: string | null;
  dismissRestoredTagToast: () => void;
  attachExistingChild: (id: number, parentId: number) => Promise<boolean>;
  undoAttachExistingChild: (id: number) => Promise<void>;
};

type ParentChange = { id: number; title: string; status: ItemStatus };
type ChildAttachToast = {
  id: number;
  title: string;
  parentStatus: ItemStatus;
  token: number;
};
type SavedItem = Item & { autoChangedParents?: ParentChange[] };

let loadRequest = 0;
let panelSession = 0;
let allItemsLoad: Promise<void> | null = null;
let tagsLoad: Promise<void> | null = null;
let tagsLoaded = false;
const itemLoadRequests = new Map<ItemType, Promise<void>>();
const itemDetailRequests = new Map<number, Promise<void>>();
const normalizeItem = <T extends Item>(item: T): T => ({
  ...item,
  tags: item.tags ?? [],
});

localStorage.removeItem('cetro-board-type');

export const useItemStore = create<ItemState>((set, get) => ({
  completedItems: [],
  retentionPeriod: 'week',
  activeType: 'Task',
  items: [],
  allItems: [],
  itemDetailsById: {},
  itemsType: null,
  tags: [],
  tagsLoading: false,
  loading: true,
  loadError: null,
  draggedId: null,
  panel: null,
  panelHistory: [],
  saving: false,
  childAttachToast: null,
  restoredTagToast: null,

  setActiveType: (type) =>
    set((state) =>
      state.activeType === type
        ? state
        : { activeType: type, loading: true, loadError: null },
    ),

  loadCompletedItems: async (filters = {}) => {
    try {
      set({ loading: true, loadError: null });
      const [done, canceled] = await Promise.all([
        invoke<ItemPage>('list_archive_items', {
          status: 'Done',
          itemType: filters.type && filters.type !== 'All types'
            ? filters.type
            : null,
          query: filters.query ?? '',
          limit: 200,
          offset: 0,
        }),
        invoke<ItemPage>('list_archive_items', {
          status: 'Canceled',
          itemType: filters.type && filters.type !== 'All types'
            ? filters.type
            : null,
          query: filters.query ?? '',
          limit: 200,
          offset: 0,
        }),
      ]);
      set({
        completedItems: [...done.items, ...canceled.items].map(normalizeItem),
      });
    } catch (error) {
      set({ loadError: errorText(error) });
    } finally {
      set({ loading: false });
    }
  },

  loadRetentionPeriod: async () => {
    try {
      const retentionPeriod = await invoke<string>('get_retention_period');
      set({ retentionPeriod });
    } catch (error) {
      set({ loadError: errorText(error) });
    }
  },

  setRetentionPeriod: async (period) => {
    const previous = get().retentionPeriod;
    set({ retentionPeriod: period });
    try {
      await invoke('set_retention_period', { period });
    } catch (error) {
      set({
        retentionPeriod: previous,
        loadError: `Could not save setting: ${errorText(error)}`,
      });
    }
  },

  loadTags: async (force = false) => {
    if (!force && tagsLoaded) return;
    if (tagsLoad) return tagsLoad;
    set({ tagsLoading: true });
    tagsLoad = (async () => {
      try {
        set({ tags: await invoke<Tag[]>('list_tags') });
        tagsLoaded = true;
      } catch (error) {
        const message = errorText(error);
        if (
          !(message.includes('Unexpected') && message.includes('list_tags')) &&
          message !== 'Unknown development command.'
        )
          set({ loadError: message });
      } finally {
        set({ tagsLoading: false });
        tagsLoad = null;
      }
    })();
    return tagsLoad;
  },

  createTag: async (name, color, workItemId = null) => {
    try {
      const result = await invoke<{ tag: Tag; restored: boolean }>('create_tag', {
        name,
        color,
        colorProvided: color !== null,
        workItemId,
      });
      const { panel } = get();
      set((state) => ({
        tags: [
          ...state.tags.filter((tag) => tag.id !== result.tag.id),
          result.tag,
        ].sort((a, b) => a.name.localeCompare(b.name)),
        restoredTagToast: result.restored ? result.tag.name : null,
        panel:
          workItemId !== null && panel?.kind === 'edit' && panel.item.id === workItemId
            ? {
                ...panel,
                item: {
                  ...panel.item,
                  tags: [...panel.item.tags.filter((tag) => tag.id !== result.tag.id), result.tag],
                },
                input: {
                  ...panel.input,
                  tagIds: [...new Set([...panel.input.tagIds, result.tag.id])],
                },
              }
            : panel?.kind === 'create'
              ? {
                  ...panel,
                  input: {
                    ...panel.input,
                    tagIds: [...new Set([...panel.input.tagIds, result.tag.id])],
                  },
                }
              : panel,
      }));
      if (workItemId !== null) {
        set((state) => ({
          items: state.items.map((item) =>
            item.id === workItemId
              ? { ...item, tags: [...item.tags.filter((tag) => tag.id !== result.tag.id), result.tag] }
              : item,
          ),
          allItems: state.allItems.map((item) =>
            item.id === workItemId
              ? { ...item, tags: [...item.tags.filter((tag) => tag.id !== result.tag.id), result.tag] }
              : item,
          ),
          completedItems: state.completedItems.map((item) =>
            item.id === workItemId
              ? { ...item, tags: [...item.tags.filter((tag) => tag.id !== result.tag.id), result.tag] }
              : item,
          ),
        }));
      }
      return result.tag;
    } catch (error) {
      set({ loadError: errorText(error) });
      return null;
    }
  },

  toggleTag: async (tag) => {
    const panel = get().panel;
    if (!panel) return;
    const attached = panel.input.tagIds.includes(tag.id);
    if (panel.kind === 'create') {
      get().updatePanel({
        tagIds: attached
          ? panel.input.tagIds.filter((id) => id !== tag.id)
          : [...panel.input.tagIds, tag.id],
      });
      return;
    }
    try {
      await invoke(attached ? 'detach_tag' : 'attach_tag', {
        workItemId: panel.item.id,
        tagId: tag.id,
      });
      const tags = attached
        ? panel.item.tags.filter((candidate) => candidate.id !== tag.id)
        : [...panel.item.tags, tag];
      const tagIds = tags.map((candidate) => candidate.id);
      set((state) => ({
        items: state.items.map((item) => item.id === panel.item.id ? { ...item, tags } : item),
        allItems: state.allItems.map((item) => item.id === panel.item.id ? { ...item, tags } : item),
        completedItems: state.completedItems.map((item) => item.id === panel.item.id ? { ...item, tags } : item),
        panel:
          state.panel?.kind === 'edit' && state.panel.item.id === panel.item.id
            ? {
                ...state.panel,
                item: { ...state.panel.item, tags },
                input: { ...state.panel.input, tagIds },
              }
            : state.panel,
      }));
      await get().loadTags(true);
    } catch (error) {
      set({ loadError: errorText(error) });
    }
  },

  updateTag: async (id, name, color) => {
    try {
      const updated = await invoke<Tag>('update_tag', { id, name, color });
      set((state) => ({
        tags: state.tags.map((tag) => tag.id === id ? updated : tag),
        items: state.items.map((item) => ({
          ...item,
          tags: item.tags.map((tag) => tag.id === id ? updated : tag),
        })),
        allItems: state.allItems.map((item) => ({
          ...item,
          tags: item.tags.map((tag) => tag.id === id ? updated : tag),
        })),
        completedItems: state.completedItems.map((item) => ({
          ...item,
          tags: item.tags.map((tag) => tag.id === id ? updated : tag),
        })),
        panel:
          state.panel?.kind === 'edit'
            ? {
                ...state.panel,
                item: {
                  ...state.panel.item,
                  tags: state.panel.item.tags.map((tag) => tag.id === id ? updated : tag),
                },
              }
            : state.panel,
      }));
      return true;
    } catch (error) {
      set({ loadError: errorText(error) });
      return false;
    }
  },

  removeTag: async (id, scope) => {
    try {
      await invoke('remove_tag', { id, scope });
      await Promise.all([
        get().loadTags(true),
        get().loadAllItems(),
        get().loadItems(get().activeType),
        get().loadCompletedItems(),
      ]);
      return true;
    } catch (error) {
      set({ loadError: errorText(error) });
      return false;
    }
  },

  restoreTag: async (id) => {
    try {
      await invoke('restore_tag', { id });
      await Promise.all([get().loadTags(true), get().loadAllItems()]);
      return true;
    } catch (error) {
      set({ loadError: errorText(error) });
      return false;
    }
  },

  loadItems: async (type) => {
    const existing = itemLoadRequests.get(type);
    if (existing) return existing;
    const request = ++loadRequest;
    set({ loading: true, loadError: null });
    const promise = (async () => {
      try {
        const items = (await invoke<Item[]>('list_items', { itemType: type })).map(normalizeItem);
        if (request === loadRequest && get().activeType === type)
          set((state) => ({
            items: items.sort(byCreation),
            itemsType: type,
            allItems: [
              ...state.allItems.filter((item) => item.type !== type),
              ...items,
            ],
          }));
      } catch (error) {
        if (request === loadRequest && get().activeType === type)
          set({ loadError: errorText(error) });
      } finally {
        itemLoadRequests.delete(type);
        if (request === loadRequest && get().activeType === type)
          set({ loading: false });
      }
    })();
    itemLoadRequests.set(type, promise);
    return promise;
  },

  loadAllItems: async (exceptType) => {
    if (allItemsLoad) return allItemsLoad;
    allItemsLoad = (async () => {
      try {
        const results = await Promise.all(
          ITEM_TYPES.map((itemType) =>
            itemType === exceptType
              ? Promise.resolve(get().allItems.filter((item) => item.type === itemType))
              : invoke<Item[]>('list_items', { itemType }).then((items) =>
                  items.map(normalizeItem),
                ),
          ),
        );
        set((state) => {
          const loaded = results.flat().map(normalizeItem);
          if (!exceptType) return { allItems: loaded };
          const activeItems = state.items.filter((item) => item.type === exceptType);
          return {
            allItems: [
              ...loaded.filter((item) => item.type !== exceptType),
              ...activeItems,
            ],
          };
        });
      } catch (error) {
        set({ loadError: errorText(error) });
      } finally {
        allItemsLoad = null;
      }
    })();
    return allItemsLoad;
  },

  searchItems: async (query, itemType) => {
    const normalized = query.trim();
    if (!normalized) return [];
    try {
      return (await invoke<Item[]>('search_items', {
        query: normalized,
        itemType: itemType ?? null,
        limit: 50,
      })).map(normalizeItem);
    } catch (error) {
      set({ loadError: errorText(error) });
      return [];
    }
  },

  loadItemDetails: async (id) => {
    const existing = itemDetailRequests.get(id);
    if (existing) return existing;
    const promise = (async () => {
      try {
        const details = await invoke<ItemDetails | null>('get_item_details', { id });
        if (details)
          set((state) => ({
            itemDetailsById: {
              ...state.itemDetailsById,
              [id]: details,
            },
          }));
      } catch (error) {
        set({ loadError: errorText(error) });
      } finally {
        itemDetailRequests.delete(id);
      }
    })();
    itemDetailRequests.set(id, promise);
    return promise;
  },

  openCreate: (parentId = null, title = '') => {
    panelSession += 1;
    const current = get().panel;
    const parent =
      parentId === null
        ? undefined
        : get().allItems.find((item) => item.id === parentId);
    const childType = parent
      ? ITEM_TYPES[ITEM_TYPES.indexOf(parent.type) + 1]
      : undefined;
    set((state) => ({
      panelHistory:
        parentId !== null && current ? [...state.panelHistory, current] : [],
      panel: {
        kind: 'create',
        input: {
          ...EMPTY_ITEM(childType ?? get().activeType),
          parentId,
          title: title.trim(),
        },
      },
    }));
  },

  openItem: (id) => {
    const item =
      get().allItems.find((candidate) => candidate.id === id) ??
      get().items.find((candidate) => candidate.id === id) ??
      get().completedItems.find((candidate) => candidate.id === id);
    if (!item) return;
    panelSession += 1;
    const current = get().panel;
    set((state) => ({
      panelHistory: current ? [...state.panelHistory, current] : [],
      panel: { kind: 'edit', item, input: itemToInput(item) },
      itemDetailsById: Object.fromEntries(
        Object.entries(state.itemDetailsById).filter(([key]) => Number(key) !== id),
      ),
    }));
    void get().loadItemDetails(id);
  },

  backPanel: () => {
    const history = get().panelHistory;
    if (!history.length) return;
    panelSession += 1;
    set({
      panel: history[history.length - 1],
      panelHistory: history.slice(0, -1),
    });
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
    set({ panel: null, panelHistory: [] });
  },

  changeType: async (type) => {
    const panel = get().panel;
    if (!panel || get().saving) return false;
    if (panel.kind === 'create') {
      const status = WORKFLOWS[type].includes(panel.input.status)
        ? panel.input.status
        : 'Backlog';
      get().updatePanel({ type, status });
      return true;
    }
    const session = panelSession;
    const status = WORKFLOWS[type].includes(panel.item.status)
      ? panel.item.status
      : 'Backlog';
    set({ saving: true, loadError: null });
    try {
      const saved = normalizeItem(await invoke<SavedItem>('update_item', {
        id: panel.item.id,
        input: { ...itemToInput(panel.item), type, status },
      }));
      get().applyParentChanges(saved);
      set((state) => ({
        items: [
          ...state.items.filter((item) => item.id !== saved.id),
          ...(state.activeType === saved.type ? [saved] : []),
        ].sort(byCreation),
        allItems: state.allItems.map((item) =>
          item.id === saved.id ? saved : item,
        ),
        completedItems: state.completedItems.map((item) =>
          item.id === saved.id ? saved : item,
        ),
        panel:
          session === panelSession &&
          state.panel?.kind === 'edit' &&
          state.panel.item.id === saved.id
            ? {
                ...state.panel,
                item: saved,
                input: {
                  ...state.panel.input,
                  type: saved.type,
                  status: WORKFLOWS[saved.type].includes(
                    state.panel.input.status,
                  )
                    ? state.panel.input.status
                    : saved.status,
                },
              }
            : state.panel,
      }));
      return true;
    } catch (error) {
      set({ loadError: `Could not save item: ${errorText(error)}` });
      return false;
    } finally {
      set({ saving: false });
    }
  },

  savePanel: async () => {
    const snapshot = get().panel;
    if (!snapshot || get().saving) return;
    const title = snapshot.input.title.trim();
    if (!title) return;
    const session = panelSession;
    const submittedInput: ItemInput = {
      type: String(snapshot.input.type) as ItemType,
      title: String(title),
      status: String(snapshot.input.status) as ItemStatus,
      priority:
        snapshot.input.priority == null
          ? null
          : (String(snapshot.input.priority) as ItemInput['priority']),
      color: snapshot.input.color == null ? null : String(snapshot.input.color),
      parentId:
        snapshot.input.parentId == null
          ? null
          : Number(snapshot.input.parentId),
      description: String(snapshot.input.description),
      startDate:
        snapshot.input.startDate == null
          ? null
          : String(snapshot.input.startDate),
      dueDate:
        snapshot.input.dueDate == null ? null : String(snapshot.input.dueDate),
      targetDate:
        snapshot.input.targetDate == null
          ? null
          : String(snapshot.input.targetDate),
      tagIds: snapshot.input.tagIds.map(Number),
    };
    set({ saving: true, loadError: null, hiddenParentNotice: false });
    try {
      const saved = normalizeItem(
        snapshot.kind === 'create'
          ? await invoke<SavedItem>('create_item', { input: submittedInput })
          : await invoke<SavedItem>('update_item', {
              id: snapshot.item.id,
              input: submittedInput,
            }),
      );
      if (
        snapshot.kind === 'create' &&
        localStorage.getItem('cetro-board-hide-inactive') === 'true' &&
        parentChainHasInactiveStatus(
          submittedInput.parentId,
          new Map(get().allItems.map((item) => [item.id, item])),
        )
      ) {
        set({ hiddenParentNotice: true });
      }
      get().applyParentChanges(saved);

      if (get().activeType === saved.type) {
        set((state) => ({
          items: (snapshot.kind === 'create'
            ? [...state.items, saved]
            : state.items.map((item) => (item.id === saved.id ? saved : item))
          ).sort(byCreation),
        }));
      }
      set((state) => ({
        allItems: [
          ...state.allItems.filter((candidate) => candidate.id !== saved.id),
          saved,
        ],
      }));
      set((state) => ({
        completedItems:
          snapshot.kind === 'edit' &&
          (saved.status === 'Done' || saved.status === 'Canceled')
            ? [
                ...state.completedItems.filter((item) => item.id !== saved.id),
                saved,
              ]
            : state.completedItems.filter((item) => item.id !== saved.id),
      }));

      if (session === panelSession) {
        set((state) => {
          const current = state.panel;
          if (!current) return state;
          const editedDuringSave = !inputsEqual(current.input, snapshot.input);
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
      allItems: state.allItems.map((item) =>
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
      const updated = normalizeItem(await invoke<SavedItem>('update_item', {
        id,
        input: { ...itemToInput(original), status },
      }));
      get().applyParentChanges(updated);
      set((state) => ({
        items: state.items
          .map((item) => (item.id === id ? updated : item))
          .sort(byCreation),
        allItems: state.allItems.map((item) =>
          item.id === id ? updated : item,
        ),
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
        completedItems: state.completedItems.filter((item) => item.id !== id),
      }));
    } catch (error) {
      set((state) => ({
        items: state.items.map((item) =>
          item.id === id && item.status === status ? original : item,
        ),
        allItems: state.allItems.map((item) =>
          item.id === id ? original : item,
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
        completedItems: state.completedItems,
      }));
    }
  },
  attachExistingChild: async (id, parentId) => {
    const original = get().allItems.find((item) => item.id === id);
    const parent = get().allItems.find((item) => item.id === parentId);
    if (!original) {
      set({ loadError: 'This item no longer exists.' });
      return false;
    }
    if (!parent) {
      set({ loadError: 'This parent item no longer exists.' });
      return false;
    }
    if (original.parentId !== null) {
      set({ loadError: 'This item already has a parent.' });
      return false;
    }
    const optimistic = {
      ...original,
      parentId,
      updatedAt: new Date().toISOString(),
    };
    set((state) => ({
      items: state.items.map((item) => (item.id === id ? optimistic : item)),
      allItems: state.allItems.map((item) =>
        item.id === id ? optimistic : item,
      ),
      completedItems: state.completedItems.map((item) =>
        item.id === id ? optimistic : item,
      ),
      panel:
        state.panel?.kind === 'edit' && state.panel.item.id === id
          ? {
              ...state.panel,
              item: optimistic,
              input:
                state.panel.input.parentId === original.parentId
                  ? { ...state.panel.input, parentId }
                  : state.panel.input,
            }
          : state.panel,
    }));
    try {
      const saved = normalizeItem(await invoke<SavedItem>('update_item', {
        id,
        input: { ...itemToInput(original), parentId },
      }));
      get().applyParentChanges(saved);
      set((state) => ({
        items: state.items
          .map((item) => (item.id === id ? saved : item))
          .sort(byCreation),
        allItems: state.allItems.map((item) => (item.id === id ? saved : item)),
        completedItems: state.completedItems.map((item) =>
          item.id === id ? saved : item,
        ),
        panel:
          state.panel?.kind === 'edit' && state.panel.item.id === id
            ? {
                ...state.panel,
                item: saved,
                input:
                  state.panel.input.parentId === parentId
                    ? { ...state.panel.input, parentId: saved.parentId }
                    : state.panel.input,
              }
            : state.panel,
        childAttachToast: {
          id: saved.id,
          title: saved.title,
          parentStatus: parent.status,
          token: Date.now(),
        },
      }));
      return true;
    } catch (error) {
      set((state) => ({
        items: state.items.map((item) =>
          item.id === id && item.parentId === parentId ? original : item,
        ),
        allItems: state.allItems.map((item) =>
          item.id === id && item.parentId === parentId ? original : item,
        ),
        completedItems: state.completedItems.map((item) =>
          item.id === id && item.parentId === parentId ? original : item,
        ),
        panel:
          state.panel?.kind === 'edit' && state.panel.item.id === id
            ? {
                ...state.panel,
                item:
                  state.panel.item.parentId === parentId
                    ? original
                    : state.panel.item,
                input:
                  state.panel.input.parentId === parentId
                    ? { ...state.panel.input, parentId: original.parentId }
                    : state.panel.input,
              }
            : state.panel,
        loadError: errorText(error),
      }));
      return false;
    }
  },
  undoAttachExistingChild: async (id) => {
    const original = get().allItems.find((item) => item.id === id);
    if (!original || original.parentId === null) {
      set({ childAttachToast: null });
      return;
    }
    const optimistic = {
      ...original,
      parentId: null,
      updatedAt: new Date().toISOString(),
    };
    set((state) => ({
      items: state.items.map((item) => (item.id === id ? optimistic : item)),
      allItems: state.allItems.map((item) =>
        item.id === id ? optimistic : item,
      ),
      completedItems: state.completedItems.map((item) =>
        item.id === id ? optimistic : item,
      ),
      panel:
        state.panel?.kind === 'edit' && state.panel.item.id === id
          ? {
              ...state.panel,
              item: optimistic,
              input:
                state.panel.input.parentId === original.parentId
                  ? { ...state.panel.input, parentId: null }
                  : state.panel.input,
            }
          : state.panel,
      childAttachToast: null,
    }));
    try {
      const saved = normalizeItem(await invoke<SavedItem>('update_item', {
        id,
        input: { ...itemToInput(original), parentId: null },
      }));
      get().applyParentChanges(saved);
      set((state) => ({
        items: state.items
          .map((item) => (item.id === id ? saved : item))
          .sort(byCreation),
        allItems: state.allItems.map((item) => (item.id === id ? saved : item)),
        completedItems: state.completedItems.map((item) =>
          item.id === id ? saved : item,
        ),
        panel:
          state.panel?.kind === 'edit' && state.panel.item.id === id
            ? {
                ...state.panel,
                item: saved,
                input:
                  state.panel.input.parentId === null
                    ? { ...state.panel.input, parentId: saved.parentId }
                    : state.panel.input,
              }
            : state.panel,
      }));
    } catch (error) {
      set((state) => ({
        items: state.items.map((item) =>
          item.id === id && item.parentId === null ? original : item,
        ),
        allItems: state.allItems.map((item) =>
          item.id === id && item.parentId === null ? original : item,
        ),
        completedItems: state.completedItems.map((item) =>
          item.id === id && item.parentId === null ? original : item,
        ),
        panel:
          state.panel?.kind === 'edit' && state.panel.item.id === id
            ? {
                ...state.panel,
                item:
                  state.panel.item.parentId === null
                    ? original
                    : state.panel.item,
                input:
                  state.panel.input.parentId === null
                    ? { ...state.panel.input, parentId: original.parentId }
                    : state.panel.input,
              }
            : state.panel,
        loadError: errorText(error),
      }));
    }
  },

  setDraggedId: (id) => set({ draggedId: id }),
  dismissError: () => set({ loadError: null }),
  parentChanges: [],
  dismissParentChanges: () => set({ parentChanges: [] }),
  hiddenParentNotice: false,
  dismissHiddenParentNotice: () => set({ hiddenParentNotice: false }),
  dismissChildAttachToast: () => set({ childAttachToast: null }),
  dismissRestoredTagToast: () => set({ restoredTagToast: null }),
  applyParentChanges: (saved) => {
    const changes = saved.autoChangedParents;
    if (!changes?.length) return;
    set((state) => {
      const apply = (item: Item): Item => {
        const change = changes.find((entry) => entry.id === item.id);
        return change
          ? {
              ...item,
              status: change.status,
              completedAt: null,
              updatedAt: saved.updatedAt,
            }
          : item;
      };
      const panel = state.panel;
      const change =
        panel?.kind === 'edit'
          ? changes.find((entry) => entry.id === panel.item.id)
          : undefined;
      return {
        parentChanges: changes,
        items: state.items.map(apply),
        allItems: state.allItems.map(apply),
        completedItems: state.completedItems.filter(
          (item) => !changes.some((entry) => entry.id === item.id),
        ),
        panel:
          panel?.kind === 'edit' && change
            ? {
                ...panel,
                item: apply(panel.item),
                input:
                  panel.input.status === panel.item.status
                    ? { ...panel.input, status: change.status }
                    : panel.input,
              }
            : panel,
      };
    });
  },
}));
