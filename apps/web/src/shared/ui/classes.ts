import type { OrderStatusView } from '@poke-life/contracts';
import { iconClass, type IconName } from './Icon.js';

const CARDS = {
  card: 'rounded-xl bg-surface shadow-(--shadow-md)',
  bowl: 'motion-lift rounded-xl bg-surface shadow-(--shadow-md) hover:shadow-(--shadow-lg)',
  side: 'motion-lift rounded-lg bg-surface shadow-(--shadow-md) hover:shadow-(--shadow-lg)',
};

export function cardClass(kind: keyof typeof CARDS = 'card'): string {
  return CARDS[kind];
}

export const panelClass = 'rounded-xl bg-surface-muted';

export const choiceCardClass =
  'flex cursor-pointer items-center gap-3 rounded-lg border border-line bg-surface p-4 has-enabled:hover:border-line-strong has-checked:border-brand has-checked:bg-brand-soft has-checked:ring-1 has-checked:ring-brand has-checked:ring-inset has-disabled:cursor-not-allowed has-disabled:opacity-60';

const PRICE_SIZES = { lg: 'text-lg', xl: 'text-xl' };

export function priceClass(size: keyof typeof PRICE_SIZES = 'xl'): string {
  return `font-display font-semibold whitespace-nowrap text-ink tabular-nums ${PRICE_SIZES[size]}`;
}

const PILL_SHAPE = 'inline-flex items-center rounded-full';
const PILL = `${PILL_SHAPE} whitespace-nowrap`;

export const kcalPillClass = `${PILL} ${iconClass('flame')} gap-1.5 bg-surface-muted py-1 pr-3 pl-2 text-sm font-medium text-ink tabular-nums before:bg-brand`;

export const maxPillClass = `${PILL} ${iconClass('lock')} gap-1 bg-accent py-0.5 pr-2.5 pl-1.5 text-xs font-semibold text-on-accent`;

export const slotBadgeClass = `inline-flex items-center rounded-full border border-line bg-surface-muted px-2.25 py-0.5 text-xs font-medium text-ink`;

const DIET_ICONS: Record<'vegan' | 'vegetarian' | 'seafood' | 'meat', IconName> = {
  vegan: 'leaf',
  vegetarian: 'sprout',
  seafood: 'fish',
  meat: 'drumstick',
};

export function dietTagClass(tag: keyof typeof DIET_ICONS): string {
  return `${PILL} ${iconClass(DIET_ICONS[tag])} gap-1 bg-accent-soft py-0.5 pr-2.5 pl-1.5 text-xs font-medium text-accent-strong`;
}

const STATUS_LOOKS: Record<OrderStatusView, string> = {
  AWAITING_PAYMENT: `${iconClass('card')} bg-surface-muted text-ink`,
  PLACED: `${iconClass('clock')} bg-surface-muted text-ink`,
  PREPARING: `${iconClass('pan')} bg-accent text-on-accent`,
  OUT_FOR_DELIVERY: `${iconClass('bike')} bg-brand-soft text-ink`,
  DELIVERED: `${iconClass('check')} bg-accent-soft text-accent-strong`,
  CANCELLED: `${iconClass('x')} bg-danger-soft text-danger`,
};

export function statusBadgeClass(status: OrderStatusView, { wrap = false } = {}): string {
  return `${PILL_SHAPE} ${wrap ? 'whitespace-normal wrap-anywhere' : 'whitespace-nowrap'} gap-1.5 py-1 pr-3.5 pl-2.5 text-sm font-semibold ${STATUS_LOOKS[status]}`;
}
