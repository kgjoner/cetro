
type BaseButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'neutral';
  iconOnly?: boolean;
};

export default function BaseButton({ variant, className, children, iconOnly, ...props }: BaseButtonProps) {
  const base = iconOnly
    ? 'grid size-8 place-items-center rounded-md bg-transparent text-muted hover:bg-surface-low hover:text-font'
    : 'inline-flex min-h-10 items-center justify-center gap-2 rounded-md border px-3 transition-colors disabled:cursor-not-allowed disabled:opacity-55';
  const variantClass = 
  variant === 'primary'
    ? 'border-transparent bg-action text-white hover:bg-action-hover'
    : variant === 'secondary'
      ? 'border-border bg-focus text-white hover:bg-focus-hover'
      : variant === 'neutral'
        ? 'border-border bg-surface text-font hover:bg-surface-low'
        : '';

  return (
    <button
      className={`${base} ${variantClass} [&_svg]:size-[1.125rem] ${className ?? ''}`}
      {...props}
    >
      {children}
    </button>
  );
}
