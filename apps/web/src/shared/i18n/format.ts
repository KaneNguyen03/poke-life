import type { Locale } from './messages.js';

const NO_BREAK_SPACE = ' ';

export function formatVnd(amount: number, locale: Locale): string {
  return `${new Intl.NumberFormat(locale).format(amount)}${NO_BREAK_SPACE}₫`;
}

export function formatKcal(kcal: number, locale: Locale): string {
  return `${new Intl.NumberFormat(locale).format(kcal)}${NO_BREAK_SPACE}kcal`;
}

const SHOP_TIME_ZONE = 'Asia/Ho_Chi_Minh';

export function formatDateTime(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: SHOP_TIME_ZONE,
  }).format(new Date(iso));
}
