import { useEffect, useId, useState } from 'react';
import type { BoardParent, Item } from '../models/item';
import { useI18n } from '../i18n';
import ItemTypeIcon from './ItemTypeIcon';

type Props = {
  items: Item[];
  selected: Item | BoardParent | undefined;
  onSelect: (id: number | null) => void;
  onOpen?: (id: number) => void;
  label: string;
  placeholder: string;
  onSearch?: (query: string) => Promise<Item[]>;
};

export default function ItemSearchSelect({
  items,
  selected,
  onSelect,
  onOpen,
  label,
  placeholder,
  onSearch,
}: Props) {
  const { t } = useI18n();
  const id = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [remoteMatches, setRemoteMatches] = useState<Item[]>([]);
  useEffect(() => {
    if (!onSearch) return;
    const normalized = query.trim();
    if (!normalized) {
      setRemoteMatches([]);
      return;
    }
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      void onSearch(normalized).then((matches) => {
        if (!cancelled) setRemoteMatches(matches);
      });
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [onSearch, query]);
  const matches = onSearch
    ? remoteMatches
    : items.filter((item) =>
        item.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
      );

  function select(item: Item) {
    onSelect(item.id);
    setQuery('');
    setOpen(false);
    setActive(0);
  }

  return (
    <div className="relative min-w-0" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      {selected ? (
        <div className="flex min-h-11 items-center gap-2 rounded-md border border-border bg-surface-sunken px-3">
          <ItemTypeIcon type={selected.type} className="size-4 shrink-0" style={{ color: selected.color ?? undefined }} />
          {onOpen ? (
            <button type="button" className="min-w-0 flex-1 truncate text-left hover:text-action" onClick={() => onOpen(selected.id)}>{selected.title}</button>
          ) : <span className="min-w-0 flex-1 truncate">{selected.title}</span>}
          <span className="shrink-0 text-caption text-muted">{t(selected.type)}</span>
          <button type="button" className="cursor-pointer px-1 text-caption text-muted hover:text-action" aria-label={t('Remove parent')} onClick={() => { onSelect(null); setQuery(''); setOpen(false); }}>×</button>
        </div>
      ) : (
        <input
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          aria-activedescendant={open && matches[active] ? `${id}-${active}` : undefined}
          value={query}
          placeholder={placeholder}
          className="min-h-11 w-full rounded-md border border-border bg-surface-sunken px-3"
          onFocus={() => { setOpen(true); setActive(0); }}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(0); }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false); }
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              setOpen(true);
              setActive((index) => Math.max(0, Math.min(matches.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1))));
            }
            if (event.key === 'Enter' && open) {
              event.preventDefault();
              const exactMatch = items.find(
                (item) =>
                  item.title.toLocaleLowerCase() ===
                  query.trim().toLocaleLowerCase(),
              );
              const match = matches[active] ?? exactMatch;
              if (match) select(match);
            }
          }}
        />
      )}
      {open && !selected && (
        <ul id={id} role="listbox" aria-label={label} className="absolute right-0 z-30 mt-1 max-h-64 w-full min-w-56 overflow-auto rounded-md border border-border bg-surface-sunken p-1 shadow-lg">
          {matches.map((item, index) => (
            <li key={item.id} id={`${id}-${index}`} role="option" aria-selected={index === active}
              className={`flex cursor-pointer items-center gap-2 rounded px-2 py-2 ${index === active ? 'bg-surface-low' : ''}`}
              onMouseDown={(event) => event.preventDefault()} onMouseMove={() => setActive(index)} onClick={() => select(item)}>
              <ItemTypeIcon type={item.type} className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{item.title}</span>
              <span className="text-caption text-muted">{t(item.type)}</span>
            </li>
          ))}
          {!matches.length && <li className="px-3 py-2 text-caption text-muted">{t('No matching parent items')}</li>}
        </ul>
      )}
    </div>
  );
}
