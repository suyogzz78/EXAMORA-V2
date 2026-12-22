import { useId } from 'react';
import clsx from 'clsx';

// Label + control + hint/error, wired for screen readers.
export default function Field({ label, hint, error, as: Control = 'input', className, children, ...props }) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="label">{label}</label>}
      <Control
        id={id}
        className={clsx('field', Control === 'textarea' && 'min-h-[96px] resize-y', error && 'border-bad focus:border-bad focus:ring-bad/25')}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...props}
      >
        {children}
      </Control>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-bad">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">{hint}</p>
      ) : null}
    </div>
  );
}
