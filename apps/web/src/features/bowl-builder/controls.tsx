import { buttonClass } from '../../shared/ui/Field.js';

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
      className={`${buttonClass('text')} ml-auto gap-1.5`}
      onClick={onRemove}
    >
      {label}
    </button>
  );
}
