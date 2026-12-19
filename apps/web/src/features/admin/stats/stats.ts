import { statsSchema, type StatsQuery } from '@poke-life/contracts';
import { queryOptions } from '@tanstack/react-query';
import type { ApiClient } from '../../../shared/api/client.js';
import { retryOnlyServerErrors } from '../../orders/OrderPlacedPage.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_DAYS = 30;
const shopDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });

export function defaultRange(now: Date): StatsQuery {
  const to = shopDate.format(now);
  const from = new Date(Date.parse(to) - (DEFAULT_DAYS - 1) * DAY_MS).toISOString().slice(0, 10);
  return { from, to };
}

export function rangeOf(params: URLSearchParams, now: Date): StatsQuery {
  const fallback = defaultRange(now);
  return { from: params.get('from') ?? fallback.from, to: params.get('to') ?? fallback.to };
}

export const statsQuery = (client: Pick<ApiClient, 'request'>, viewer: string, range: StatsQuery) =>
  queryOptions({
    queryKey: ['admin-stats', viewer, range.from, range.to],
    queryFn: () =>
      client.request(`/admin/stats?${new URLSearchParams({ ...range }).toString()}`, statsSchema),
    retry: retryOnlyServerErrors,
  });
