const stepClass =
  'size-8 rounded-lg border border-line text-lg leading-none disabled:cursor-not-allowed disabled:opacity-40';

export function Stepper({
  count,
  max,
  field,
  lessLabel,
  moreLabel,
  onLess,
  onMore,
}: {
  count: number;
  max: number;
  field: 'portions' | 'quantity';
  lessLabel: string;
  moreLabel: string;
  onLess: () => void;
  onMore: () => void;
}) {
  return (
    <span className="flex items-center gap-2">
      <button
        type="button"
        data-action="decrement"
        aria-label={lessLabel}
        disabled={count <= 1}
        className={stepClass}
        onClick={onLess}
      >
        −
      </button>
      <span data-field={field} className="w-6 text-center font-semibold">
        {count}
      </span>
      <button
        type="button"
        data-action="increment"
        aria-label={moreLabel}
        disabled={count >= max}
        className={stepClass}
        onClick={onMore}
      >
        +
      </button>
    </span>
  );
}

export function RemoveButton({
  label,
  accessibleName,
  onRemove,
}: {
  label: string;
  accessibleName: string;
  onRemove: () => void;
}) {
  return (
    <button
      type="button"
      data-action="remove"
      aria-label={accessibleName}
      className="text-sm font-semibold text-muted underline"
      onClick={onRemove}
    >
      {label}
    </button>
  );
}
