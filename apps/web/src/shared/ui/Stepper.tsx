import { iconClass } from './Icon.js';

const stepClass =
  'motion-press grid size-[44px] shrink-0 cursor-pointer place-items-center rounded-full border-[1.5px] border-line-strong bg-surface text-ink can-hover:bg-surface-muted disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-45 before:size-[20px]';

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
    <span className="flex items-center gap-1">
      <button
        type="button"
        data-action="decrement"
        aria-label={lessLabel}
        disabled={count <= 1}
        className={`${stepClass} ${iconClass('minus')}`}
        onClick={onLess}
      />
      <span
        data-field={field}
        className="min-w-7 text-center font-display text-xl leading-none font-[650] tabular-nums"
      >
        {count}
      </span>
      <button
        type="button"
        data-action="increment"
        aria-label={moreLabel}
        disabled={count >= max}
        className={`${stepClass} ${iconClass('plus')}`}
        onClick={onMore}
      />
    </span>
  );
}
