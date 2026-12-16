import type { ReactNode, SelectHTMLAttributes } from 'react';
import { ChevronDownIcon } from '../../assets/Icons';
import './select-field.css';

type Props = SelectHTMLAttributes<HTMLSelectElement> & {
  label?: ReactNode;
  labelClassName?: string;
  wrapperClassName?: string;
};

export default function SelectField({ label, id, className = '', labelClassName = '', wrapperClassName = '', children, ...props }: Props) {
  const control = <span className={`select-field-control ${wrapperClassName}`}>
    <select id={id} className={`select-field ${className}`} {...props}>{children}</select>
    <ChevronDownIcon />
  </span>;
  return label ? <label className={`select-field-label ${labelClassName}`} htmlFor={id}>{label}{control}</label> : control;
}
