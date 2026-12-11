export type IconName =
  | 'arrow'
  | 'bag'
  | 'bag-plus'
  | 'bike'
  | 'card'
  | 'check'
  | 'clock'
  | 'drumstick'
  | 'fish'
  | 'flame'
  | 'info'
  | 'leaf'
  | 'lock'
  | 'minus'
  | 'pan'
  | 'plus'
  | 'ring'
  | 'sprout'
  | 'x';

export function iconClass(name: IconName, side: 'before' | 'after' = 'before'): string {
  return `icon-${side} icon-${name}`;
}

export function Icon({ name }: { name: IconName }) {
  return <span aria-hidden="true" className={`icon icon-${name}`} />;
}

export function BowlMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false" className={className}>
      <circle className="fill-accent" cx="27.5" cy="15.5" r="5.5" />
      <circle className="fill-food-greens-light" cx="12.5" cy="16" r="5" />
      <path className="fill-food-salmon" d="M16 15.5l5-6 6.5 4-3 6.5z" />
      <path className="fill-brand" d="M3.5 18.5h33c0 9.4-7.4 16-16.5 16s-16.5-6.6-16.5-16z" />
    </svg>
  );
}
