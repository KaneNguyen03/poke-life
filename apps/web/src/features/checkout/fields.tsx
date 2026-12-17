import { useId } from 'react';
import { choiceCardClass } from '../../shared/ui/classes.js';
import { inputClass } from '../../shared/ui/Field.js';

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
        className={`${inputClass} py-2.5`}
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
  options: readonly { value: string; label: string; note: string }[];
  initial: string;
}) {
  const id = useId();
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-ink">{legend}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((option) => (
          <label key={option.value} className={choiceCardClass}>
            <input
              type="radio"
              name={name}
              value={option.value}
              defaultChecked={option.value === initial}
              aria-labelledby={`${id}-${option.value}`}
              aria-describedby={`${id}-${option.value}-note`}
              className="size-5 shrink-0 accent-brand"
            />
            <span className="flex min-w-0 flex-col wrap-anywhere">
              <span id={`${id}-${option.value}`} className="font-semibold">
                {option.label}
              </span>
              <span id={`${id}-${option.value}-note`} className="text-sm text-muted">
                {option.note}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
