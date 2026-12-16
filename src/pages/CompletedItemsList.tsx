import type { Item } from '../models/item';
import ItemCard from '../components/ItemCard';

export default function CompletedItemsList({
  title,
  items,
  openItem,
}: {
  title: 'Done' | 'Canceled';
  items: Item[];
  openItem: (id: number) => void;
}) {
  const headingId = `${title.toLowerCase()}-items-heading`;
  return (
    <section className="completed-list" aria-labelledby={headingId}>
      <header>
        <h2 id={headingId}>{title}</h2>
        <span>{items.length}</span>
      </header>
      {items.length ? (
        items.map((item) => (
          <div className="completed-card" key={item.id}>
            <span className="completed-type">{item.type}</span>
            <ItemCard
              item={item}
              draggedId={null}
              setDraggedId={() => {}}
              openItem={openItem}
            />
          </div>
        ))
      ) : (
        <p className="page-empty">No {title.toLowerCase()} items match.</p>
      )}
    </section>
  );
}
