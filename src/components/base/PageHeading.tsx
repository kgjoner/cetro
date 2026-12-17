import type { ReactNode } from 'react';

export default function PageHeading({
  title,
  description,
  action,
  className = '',
}: {
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={`mb-6 flex items-center justify-between gap-5 max-[47.5rem]:mb-5 ${className}`}
    >
      <div>
        <h1 className="m-0 text-page font-cetro uppercase">{title}</h1>
        <p className="mt-2 text-label text-muted">{description}</p>
      </div>
      {action}
    </header>
  );
}
