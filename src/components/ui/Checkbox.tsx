import { useId } from 'react';
import type { InputHTMLAttributes } from 'react';

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  checked: boolean;
  onCheckedChange?: (checked: boolean) => void;
  label?: React.ReactNode;
}

export function Checkbox({
  checked,
  onChange,
  onCheckedChange,
  label,
  id,
  className = '',
  title,
  ...props
}: CheckboxProps) {
  const fallbackId = useId();
  const inputId = id ?? fallbackId;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange?.(e);
    onCheckedChange?.(e.target.checked);
  };

  return (
    <label
      htmlFor={inputId}
      className={`ui-checkbox-wrapper ${className}`.trim()}
      title={title}
    >
      <input
        type="checkbox"
        id={inputId}
        checked={checked}
        onChange={handleChange}
        className="ui-checkbox-input"
        {...props}
      />
      <span className="ui-checkbox-box" aria-hidden>
        <svg className="ui-checkbox-check" viewBox="0 0 12 10" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M1 5.5L4.5 9L11 1" />
        </svg>
      </span>
      {label != null && <span className="ui-checkbox-label">{label}</span>}
    </label>
  );
}
