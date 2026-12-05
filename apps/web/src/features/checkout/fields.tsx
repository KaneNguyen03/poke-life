import { useId } from 'react';

const CONTROL =
  'rounded-lg border border-line bg-surface px-3 py-2 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/30';

export function TextArea({
  label,
  name,
  hint,
  invalid,
}: {
  label: string;
  name: string;
  hint: string;
  invalid: boolean;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <textarea
        id={id}
        name={name}
        rows={3}
        aria-invalid={invalid}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={CONTROL}
      />
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Choice({
  legend,
  name,
  options,
  initial,
}: {
  legend: string;
  name: string;
  options: readonly { value: string; label: string }[];
  initial: string;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium text-ink">{legend}</legend>
      {options.map((option) => (
        <label key={option.value} className="flex items-center gap-2">
          <input
            type="radio"
            name={name}
            value={option.value}
            defaultChecked={option.value === initial}
            className="accent-brand"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}
