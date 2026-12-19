import { z } from 'zod';
import { orderStatusSchema } from './orders.js';

export const MAX_STATS_DAYS = 366;
const DAY_MS = 24 * 60 * 60 * 1000;

const localDate = z.iso
  .date()
  .refine((day) => day >= '0001-01-01', { error: 'Year 0000 has no days' });

/** `GET /admin/stats`: whole days in `Asia/Ho_Chi_Minh`, `from` and `to` both included. */
export const statsQuerySchema = z
  .strictObject({ from: localDate, to: localDate })
  .refine(({ from, to }) => from <= to, { path: ['to'], error: 'Must not be before from' })
  .refine(({ from, to }) => (Date.parse(to) - Date.parse(from)) / DAY_MS < MAX_STATS_DAYS, {
    path: ['from'],
    error: `At most ${String(MAX_STATS_DAYS)} days`,
  });
export type StatsQuery = z.infer<typeof statsQuerySchema>;

const ranked = z.strictObject({
  id: z.uuid(),
  nameEn: z.string(),
  nameVi: z.string(),
  count: z.int(),
});
export type RankedView = z.infer<typeof ranked>;

/**
 * Design §7.3. Money and the rankings count DELIVERED orders only; `ordersByStatus` counts every
 * order of the range. An order belongs to the local day it was placed on.
 */
export const statsSchema = z.strictObject({
  revenueByDay: z.array(z.strictObject({ day: localDate, revenueVnd: z.int() })),
  ordersByStatus: z.record(orderStatusSchema, z.int()),
  averageOrderVnd: z.int().nullable(),
  topProducts: z.array(ranked).max(5),
  topIngredients: z.array(ranked).max(5),
  averageBowlKcal: z.int().nullable(),
});
export type StatsView = z.infer<typeof statsSchema>;
