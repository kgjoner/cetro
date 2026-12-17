import type { ReactNode, SelectHTMLAttributes } from 'react';
import { ChevronDownIcon } from '../../assets/Icons';

type Props = SelectHTMLAttributes<HTMLSelectElement> & {
  label?: ReactNode;
  labelClassName?: string;
  wrapperClassName?: string;
};

export default function SelectField({
  label,
  id,
  className = '',
  labelClassName = '',
  wrapperClassName = '',
  children,
  ...props
}: Props) {
  const control = (
    <span
      className={`relative inline-flex min-w-0 items-center ${wrapperClassName}`}
    >
      <select
        id={id}
        className={`h-9 w-full min-w-32 appearance-none rounded-md border border-border bg-surface-sunken py-0 pl-3 pr-8 text-font focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus ${className}`}
        {...props}
      >
        {children}
      </select>
      <span className="pointer-events-none absolute right-2.5 size-4 text-muted">
        <ChevronDownIcon />
      </span>
    </span>
  );
  return label ? (
    <label
      className={`flex flex-col gap-2 text-sm text-muted ${labelClassName}`}
      htmlFor={id}
    >
      {label}
      {control}
    </label>
  ) : (
    control
  );
}
