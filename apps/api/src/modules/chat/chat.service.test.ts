import { describe, expect, it } from 'vitest';
import { ascendingIds } from './chat.service.js';

describe('ascendingIds', () => {
  it('gives UUID v7 ids that ascend even when many fall in one millisecond', () => {
    const next = ascendingIds();
    const ids = Array.from({ length: 1_000 }, next);
    expect(
      ids.every((id) =>
        /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id),
      ),
    ).toBe(true);
    expect(ids).toEqual([...ids].sort());
    expect(new Set(ids).size).toBe(1_000);
  });
});
