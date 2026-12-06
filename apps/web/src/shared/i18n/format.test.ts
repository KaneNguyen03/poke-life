import { describe, expect, it } from 'vitest';
import { formatDateTime, formatKcal, formatVnd } from './format.js';

describe('formatters', () => {
  it('groups a VND price by the locale and ends it with a no-break space and ₫', () => {
    expect(formatVnd(159_000, 'en')).toBe('159,000 ₫');
    expect(formatVnd(159_000, 'vi')).toBe('159.000 ₫');
  });

  it('ends kcal with a no-break space and kcal', () => {
    expect(formatKcal(843, 'en')).toBe('843 kcal');
    expect(formatKcal(843, 'vi')).toBe('843 kcal');
  });

  it("writes a time in the visitor's locale, in the shop's time zone, named GMT+7", () => {
    expect(formatDateTime('2026-12-04T00:00:00.000Z', 'en')).toBe('Dec 4, 2026, 7:00 AM GMT+7');
    expect(formatDateTime('2026-12-04T00:00:00.000Z', 'vi')).toBe('07:00 GMT+7 4 thg 12, 2026');
  });
});
