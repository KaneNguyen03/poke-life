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

export function LetterMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false" className={className}>
      <g transform="translate(2.6 0)">
        <path
          className="fill-brand"
          fillRule="evenodd"
          d="M7.5 17.5a12 12 0 1 0 24 0a12 12 0 1 0-24 0zM13.4 17.5a6.6 7.4 0 1 0 13.2 0a6.6 7.4 0 1 0-13.2 0z"
        />
        <path
          className="fill-brand stroke-brand"
          strokeWidth="0.8"
          strokeLinejoin="round"
          d="M13 5.4V34.5c0 .6 1.6 1 3.6 1.1v2.2H3.4v-2.2c2-.1 3.6-.5 3.6-1.1V10.4c-1.2-.4-2.4-.6-3.6-.7V8.3z"
        />
        <g
          className="stroke-food-outline dark:stroke-none"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <g transform="rotate(20 21.3 15.4)">
            <rect className="fill-food-salmon" x="18.8" y="12.9" width="5" height="5" rx="1" />
            <path className="stroke-food-salmon-fat" fill="none" d="M19.9 14.6h2.8M19.9 16.3h2.8" />
          </g>
          <path
            className="fill-food-greens-light"
            d="M15.8 22.3c-.3-2.4.9-3.6 2.9-3.3.1 2-.9 3.1-2.9 3.3z"
          />
        </g>
      </g>
    </svg>
  );
}
