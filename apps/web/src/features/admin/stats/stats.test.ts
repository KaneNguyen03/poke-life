import { statsSchema } from '@poke-life/contracts';
import { describe, expect, it, vi } from 'vitest';
import { defaultRange, rangeOf, statsQuery } from './stats.js';

describe('the statistics range', () => {
  it('defaults to the 30 days that end today in Asia/Ho_Chi_Minh (design §7.3)', () => {
    expect(defaultRange(new Date('2026-12-18T17:30:00.000Z'))).toEqual({
      from: '2026-11-20',
      to: '2026-12-19',
    });
    expect(defaultRange(new Date('2026-12-18T16:59:00.000Z'))).toEqual({
      from: '2026-11-19',
      to: '2026-12-18',
    });
  });

  it('takes from and to from the address, each falling back to the default', () => {
    const now = new Date('2026-12-19T03:00:00.000Z');
    expect(rangeOf(new URLSearchParams('from=2026-12-01&to=2026-12-03'), now)).toEqual({
      from: '2026-12-01',
      to: '2026-12-03',
    });
    expect(rangeOf(new URLSearchParams('from=2026-12-01'), now)).toEqual({
      from: '2026-12-01',
      to: '2026-12-19',
    });
    expect(rangeOf(new URLSearchParams(), now)).toEqual({ from: '2026-11-20', to: '2026-12-19' });
  });

  it('asks GET /admin/stats for the range, parsed with the contract, one cache entry per viewer and range', async () => {
    const request = vi.fn().mockResolvedValue({});
    const query = statsQuery({ request }, 'admin-1', { from: '2026-12-01', to: '2026-12-03' });
    expect(query.queryKey).toEqual(['admin-stats', 'admin-1', '2026-12-01', '2026-12-03']);
    await query.queryFn?.({} as never);
    expect(request).toHaveBeenCalledWith('/admin/stats?from=2026-12-01&to=2026-12-03', statsSchema);
  });
});
