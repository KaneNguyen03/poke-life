import { describe, expect, it } from 'vitest';
import { slotForPath } from './slot.js';

describe('slotForPath', () => {
  it.each([
    ['/', 'customer'],
    ['/login', 'customer'],
    ['/register', 'customer'],
    ['/administrator', 'customer'],
    ['/admin', 'admin'],
    ['/admin/', 'admin'],
    ['/admin/login', 'admin'],
  ])('%s uses the %s slot', (pathname, slot) => {
    expect(slotForPath(pathname)).toBe(slot);
  });
});
