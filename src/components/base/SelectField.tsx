import {
  Children,
  isValidElement,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type ButtonHTMLAttributes,
} from 'react';
import { ChevronDownIcon } from '../../assets/Icons';

type OptionProps = { value?: string; disabled?: boolean; children?: ReactNode };
type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange' | 'value'> & {
  value?: string | number | readonly string[];
  defaultValue?: string | number;
  name?: string;
  required?: boolean;
  label?: ReactNode;
  labelClassName?: string;
  wrapperClassName?: string;
  onChange?: (event: { target: { value: string }; currentTarget: { value: string } }) => void;
};

/** Styled option content for SelectField. Like native options, keep each option non-interactive. */
export function SelectOption(_props: OptionProps) {
  return null;
}

/** A customizable, keyboard accessible listbox select. */
export default function SelectField({
  label,
  id,
  className = '',
  labelClassName = '',
  wrapperClassName = '',
  children,
  value,
  defaultValue,
  onChange,
  disabled,
  required,
  name,
  ...props
}: Props) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const listId = `${controlId}-options`;
  const options = Children.toArray(children).filter(isValidElement).map((child) => {
    const option = child as React.ReactElement<OptionProps>;
    return {
      value: String(option.props.value ?? ''),
      disabled: Boolean(option.props.disabled),
      content: option.props.children,
      label: typeof option.props.children === 'string' ? option.props.children : String(option.props.value ?? ''),
    };
  });
  const [internalValue, setInternalValue] = useState(String(defaultValue ?? options[0]?.value ?? ''));
  const selectedValue = String(value ?? internalValue);
  const selected = options.find((option) => option.value === selectedValue) ?? options[0];
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(Math.max(0, options.findIndex((option) => option.value === selectedValue)));
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useLayoutEffect(() => {
    if (!open || !listRef.current || !buttonRef.current) return;
    const list = listRef.current;
    const button = buttonRef.current;
    list.showPopover();

    const position = () => {
      const rect = button.getBoundingClientRect();
      const gap = 4;
      const viewportPadding = 8;
      const width = Math.min(rect.width, window.innerWidth - viewportPadding * 2);
      const below = window.innerHeight - rect.bottom - gap - viewportPadding;
      const above = rect.top - gap - viewportPadding;
      const openAbove = below < Math.min(list.scrollHeight, 240) && above > below;
      const available = Math.max(0, openAbove ? above : below);
      list.style.width = `${width}px`;
      list.style.maxHeight = `min(15rem, ${available}px)`;
      list.style.left = `${Math.max(viewportPadding, Math.min(rect.left, window.innerWidth - width - viewportPadding))}px`;
      list.style.top = `${openAbove ? rect.top - gap - list.getBoundingClientRect().height : rect.bottom + gap}px`;
    };
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => {
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
      if (list.matches(':popover-open')) list.hidePopover();
    };
  }, [open]);

  const choose = (index: number) => {
    const option = options[index];
    if (!option || option.disabled) return;
    setInternalValue(option.value);
    if (option.value !== selectedValue)
      onChange?.({ target: { value: option.value }, currentTarget: { value: option.value } });
    setOpen(false);
    buttonRef.current?.focus();
  };
  const openAt = (index = options.findIndex((option) => option.value === selectedValue)) => {
    const next = index < 0 ? 0 : index;
    setActiveIndex(next);
    setOpen(true);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      if (!open) openAt();
      else setActiveIndex((index) => (index + direction + options.length) % options.length);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex(event.key === 'Home' ? 0 : options.length - 1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (open) choose(activeIndex);
      else openAt();
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === 'Tab') setOpen(false);
    else if (event.key.length === 1) {
      const start = Math.max(0, options.findIndex((option) => option.value === selectedValue) + 1);
      const rotated = [...options.slice(start), ...options.slice(0, start)];
      const match = rotated.find((option) => !option.disabled && option.label.toLocaleLowerCase().startsWith(event.key.toLocaleLowerCase()));
      if (match) {
        const index = options.indexOf(match);
        setActiveIndex(index);
        setOpen(true);
      }
    }
  };

  const control = (
    <span className={`relative inline-flex min-w-0 items-center ${wrapperClassName}`}>
      <button
        {...props}
        ref={buttonRef}
        id={controlId}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-required={required || undefined}
        aria-activedescendant={open ? `${listId}-${activeIndex}` : undefined}
        className={`flex h-9 w-full min-w-32 items-center justify-between gap-2 rounded-md border border-border bg-surface-sunken py-0 pl-3 pr-2 text-left text-font ${className}`}
        onKeyDown={onKeyDown}
        onClick={() => open ? setOpen(false) : openAt()}
        onBlur={(event) => {
          if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node | null)) setOpen(false);
        }}
      >
        <span className="grid min-w-0 flex-1 items-center whitespace-nowrap">
          {options.map((option, index) => (
            <span key={index} aria-hidden="true" className="invisible col-start-1 row-start-1 flex items-center gap-2">
              {option.content}
            </span>
          ))}
          <span className="col-start-1 row-start-1 flex items-center gap-2">{selected?.content}</span>
        </span>
        <span className="size-4 shrink-0 text-muted"><ChevronDownIcon /></span>
      </button>
      {name && <input type="hidden" name={name} value={selectedValue} />}
      {open && (
        <ul
          ref={listRef}
          id={listId}
          popover="manual"
          role="listbox"
          aria-label={props['aria-label'] as string | undefined}
          className="fixed inset-auto m-0 overflow-auto rounded-md border border-border bg-surface-sunken p-0 text-font shadow-lg"
        >
          {options.map((option, index) => (
            <li
              id={`${listId}-${index}`}
              key={`${option.value}-${index}`}
              role="option"
              aria-selected={option.value === selectedValue}
              aria-disabled={option.disabled || undefined}
              className={`flex gap-2 cursor-pointer items-center px-3 py-2 ${index === activeIndex ? 'bg-surface-low' : ''} ${option.disabled ? 'opacity-50' : ''}`}
              onMouseEnter={() => setActiveIndex(index)}
              onMouseDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
              }}
              onClick={(event) => {
                event.stopPropagation();
                choose(index);
              }}
            >{option.content}</li>
          ))}
        </ul>
      )}
    </span>
  );
  return label ? (
    <div className={`flex flex-col gap-2 text-label text-muted ${labelClassName}`}>
      <label htmlFor={controlId}>{label}</label>
      {control}
    </div>
  ) : control;
}
