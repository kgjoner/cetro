import type { ReactNode } from 'react';
import './page-heading.css';

export default function PageHeading({ title, description, action, className = '' }: { title: string; description: string; action?: ReactNode; className?: string }) {
  return <header className={`page-heading ${className}`}><div><h1>{title}</h1><p>{description}</p></div>{action}</header>;
}
