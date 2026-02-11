import { useId } from 'react';
import type { TextareaHTMLAttributes } from 'react';

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export function Textarea({ label, error, id, className = '', ...props }: TextareaProps) {
  const fallbackId = useId();
  const textareaId = id ?? fallbackId;

  return (
    <div className={`ui-textarea-wrap ${className}`.trim()}>
      {label && (
        <label htmlFor={textareaId} className="ui-textarea-label">
          {label}
        </label>
      )}
      <textarea id={textareaId} className="ui-textarea" {...props} />
      {error && <span className="ui-input-error">{error}</span>}
    </div>
  );
}
