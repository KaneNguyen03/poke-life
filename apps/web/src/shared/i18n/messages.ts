import { LOCALES } from '@poke-life/contracts';
import en from './locales/en.json';
import vi from './locales/vi.json';

export type Locale = (typeof LOCALES)[number];
export type MessageKey = keyof typeof en;
export type Catalog = Readonly<Record<string, string>>;

export const CATALOGS: Readonly<Record<Locale, Catalog>> = { en, vi };
export const DEFAULT_LOCALE: Locale = 'en';

export function isLocale(value: unknown): value is Locale {
  return LOCALES.some((locale) => locale === value);
}

export function translate(
  locale: Locale,
  key: MessageKey,
  values: Readonly<Record<string, string>> = {},
): string {
  const template = CATALOGS[locale][key] ?? CATALOGS[DEFAULT_LOCALE][key] ?? key;
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) => values[name] ?? placeholder);
}

export function preferredLocale(languages: readonly string[]): Locale {
  const match = languages
    .map((language) => language.toLowerCase().split('-')[0])
    .find((language) => isLocale(language));
  return isLocale(match) ? match : DEFAULT_LOCALE;
}
