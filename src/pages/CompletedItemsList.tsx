import type { Item } from '../models/item';
import ItemCard from '../components/ItemCard';
import { useI18n } from '../i18n';

export default function CompletedItemsList({
  title,
  items,
  openItem,
}: {
  title: 'Done' | 'Canceled';
  items: Item[];
  openItem: (id: number) => void;
}) {
  const { t } = useI18n();
  const headingId = `${title.toLowerCase()}-items-heading`;
  return (
    <section className="grid min-w-0 content-start gap-3 rounded-lg border border-border bg-surface-low p-3" aria-labelledby={headingId}>
      <header className="flex items-center gap-2 px-0.5 pb-2">
        <h2 className="m-0 text-body font-semibold" id={headingId}>{t(title)}</h2>
        <span className="grid size-5 place-items-center rounded-full bg-surface text-caption text-muted">{items.length}</span>
      </header>
      {items.length ? (
        items.map((item) => (
          <div className="grid gap-1" key={item.id}>
            <span className="pl-1 text-caption text-muted">{t(item.type)}</span>
            <ItemCard
              item={item}
              draggedId={null}
              setDraggedId={() => {}}
              openItem={openItem}
            />
          </div>
        ))
      ) : (
        <p className="m-0 px-2 py-5 text-center text-label text-muted">{t('No {status} items match.', { status: t(title).toLowerCase() })}</p>
      )}
    </section>
  );
}
