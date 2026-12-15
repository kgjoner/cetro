import './base-button.css';

type BaseButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary';
  iconOnly?: boolean;
};

export default function BaseButton({ variant, className, children, iconOnly, ...props }: BaseButtonProps) {
  return (
    <button
      className={`${iconOnly ? 'icon-button' : 'button'} ${variant ? `button-${variant}` : ''} ${className ?? ''}`}
      {...props}
    >
      {children}
    </button>
  );
}
