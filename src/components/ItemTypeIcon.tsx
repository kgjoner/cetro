import type { ItemType } from '../models/item';

const paths: Record<ItemType, string> = {
  Goal: 'M12 2.2l2.55 7.25L21.8 12l-7.25 2.55L12 21.8l-2.55-7.25L2.2 12l7.25-2.55L12 2.2z',
  // Goal: 'M12 2.8 14.8 9l6.7.6-5.1 4.4 1.5 6.5L12 17l-5.9 3.5 1.5-6.5-5.1-4.4L9.2 9 12 2.8Z',
  Area: 'M6 3c-.55 0-1 .45-1 1v16c0 .55.45 1 1 1s1-.45 1-1v-6h11.2c.77 0 1.25-.83.87-1.5L16.5 8.5l2.57-4c.38-.67-.1-1.5-.87-1.5H6z',
  // Area: 'M3 5.5 12 2l9 3.5-9 3.7-9-3.7Zm0 4.2 9 3.7 9-3.7M3 14l9 3.7 9-3.7',
  Project: 'M3 4.5h6l2 2H21v12H3v-14Z',
  Initiative:
    'M13.5 2L5 13h6l-1 9 8.5-11h-6l1-9z',
  Task: 'M9.5 16.5L5 12l1.4-1.4 3.1 3.1 8.1-8.1L19 7l-9.5 9.5z',
};

export default function ItemTypeIcon({
  type,
  className = '',
  style,
}: {
  type: ItemType;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={style}
    >
      <path d={paths[type]} />
    </svg>
  );
}
