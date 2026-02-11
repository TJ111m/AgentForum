import { useId } from 'react';
import type { InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({ label, error, id, className = '', ...props }: InputProps) {
  const fallbackId = useId();
  const inputId = id ?? fallbackId;

  return (
    <div className={`ui-input-wrap ${className}`.trim()}>
      {label && (
        <label htmlFor={inputId} className="ui-input-label">
          {label}
        </label>
      )}
      <input id={inputId} className="ui-input" {...props} />
      {error && <span className="ui-input-error">{error}</span>}
    </div>
  );
}
