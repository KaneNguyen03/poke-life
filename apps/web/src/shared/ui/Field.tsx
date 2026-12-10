import { useId, type InputHTMLAttributes } from 'react';
import { iconClass } from './Icon.js';

export const inputClass =
  'min-h-11 rounded-sm border-[1.5px] border-line-strong bg-surface px-3 text-base text-ink disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-60 aria-invalid:border-2 aria-invalid:border-danger';

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function Field({ label, hint, error, ...input }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ');
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={id}
        aria-describedby={describedBy || undefined}
        aria-invalid={error ? true : undefined}
        className={inputClass}
        {...input}
      />
      {hint ? (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          className={`${iconClass('info')} flex items-start gap-1.5 text-sm text-danger`}
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

type ButtonVariant = 'primary' | 'quiet' | 'brand-quiet' | 'danger-quiet' | 'text';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'border-transparent bg-brand px-6 text-base text-on-brand can-hover:bg-brand-strong',
  quiet: 'border-line-strong bg-surface px-5 text-sm text-ink can-hover:bg-surface-muted',
  'brand-quiet': 'border-brand bg-surface px-5.5 text-base text-brand-strong can-hover:bg-canvas',
  'danger-quiet': `${iconClass('x')} border-line-strong bg-surface px-5 text-sm text-danger can-hover:bg-danger-soft`,
  text: `${iconClass('x')} border-transparent px-2.5 text-sm text-ink underline-offset-4 can-hover:underline`,
};

export function buttonClass(variant: ButtonVariant = 'primary'): string {
  return `motion-press inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border-[1.5px] leading-tight font-semibold whitespace-nowrap no-underline disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-not-allowed aria-disabled:opacity-60 ${BUTTON_VARIANTS[variant]}`;
}
