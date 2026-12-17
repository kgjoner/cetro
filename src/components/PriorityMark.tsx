import type { Item } from '../models/item';

const priorityStyle = {
  highest: 'text-red-600',
  high: 'text-orange-600',
  medium: 'text-yellow-600',
  low: 'text-blue-600',
  lowest: 'text-slate-500',
} as const;

export default function PriorityMark({
  priority,
}: {
  priority: NonNullable<Item['priority']>;
}) {
  const paths: Record<typeof priority, string> = {
    highest: 'M5 12l7-7 7 7M5 19l7-7 7 7',
    high: 'M5 15l7-7 7 7',
    medium: 'M5 12h14',
    low: 'M5 9l7 7 7-7',
    lowest: 'M5 5l7 7 7-7M5 12l7 7 7-7',
  };
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`size-4 opacity-70 ${priorityStyle[priority]}`}
    >
      <path d={paths[priority]} />
    </svg>
  );
}
