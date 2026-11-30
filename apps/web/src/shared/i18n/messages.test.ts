import { LOCALES } from '@poke-life/contracts';
import { describe, expect, it } from 'vitest';
import { CATALOGS, preferredLocale, translate } from './messages.js';

describe('i18n catalogs', () => {
  it('en and vi have identical keys', () => {
    const [first, ...rest] = LOCALES.map((locale) => Object.keys(CATALOGS[locale]).sort());
    for (const keys of rest) expect(keys).toEqual(first);
  });

  it('gives every message a non-empty text with the same placeholders in each locale', () => {
    for (const key of Object.keys(CATALOGS.en)) {
      const placeholders = LOCALES.map((locale) => {
        const text = CATALOGS[locale][key] ?? '';
        expect(text.trim(), `${locale}:${key}`).not.toBe('');
        return [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
      });
      for (const each of placeholders) expect(each, key).toEqual(placeholders[0]);
    }
  });

  it('fills placeholders', () => {
    expect(translate('vi', 'session.signedInAs', { name: 'Lan' })).toBe('Đã đăng nhập: Lan');
  });

  it('picks the first supported browser language', () => {
    expect(preferredLocale(['vi-VN', 'en-US'])).toBe('vi');
    expect(preferredLocale(['fr-FR'])).toBe('en');
  });
});
