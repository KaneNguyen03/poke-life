import { describe, expect, it } from 'vitest';
import { formatKcal, formatVnd } from './format.js';

describe('formatters', () => {
  it('groups a VND price by the locale and ends it with a no-break space and ₫', () => {
    expect(formatVnd(159_000, 'en')).toBe('159,000 ₫');
    expect(formatVnd(159_000, 'vi')).toBe('159.000 ₫');
  });

  it('ends kcal with a no-break space and kcal', () => {
    expect(formatKcal(843, 'en')).toBe('843 kcal');
    expect(formatKcal(843, 'vi')).toBe('843 kcal');
  });
});
