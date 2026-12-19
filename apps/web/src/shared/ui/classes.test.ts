import { describe, expect, it } from 'vitest';
import { statusBadgeClass } from './classes.js';

const classesOf = (classes: string) => classes.split(' ');

describe('statusBadgeClass', () => {
  it('lets a badge wrap with the wrap option, inside a long word too: whitespace-normal and wrap-anywhere, not whitespace-nowrap', () => {
    const wrapping = classesOf(statusBadgeClass('OUT_FOR_DELIVERY', { wrap: true }));
    expect(wrapping).toContain('whitespace-normal');
    expect(wrapping).toContain('wrap-anywhere');
    expect(wrapping).not.toContain('whitespace-nowrap');
  });

  it('keeps whitespace-nowrap without the wrap option', () => {
    const kept = classesOf(statusBadgeClass('OUT_FOR_DELIVERY'));
    expect(kept).toContain('whitespace-nowrap');
    expect(kept).not.toContain('whitespace-normal');
    expect(kept).not.toContain('wrap-anywhere');
  });
});
