import { z } from 'zod';

/** Route params of a resource addressed by its id, for example `/orders/:id`. */
export const idParamsSchema = z.strictObject({ id: z.uuid() });
export type IdParams = z.infer<typeof idParamsSchema>;

/** Lists are cursor-paginated with at most 50 items per page (design §6.1). */
export const MAX_PAGE_SIZE = 50;

export const pageQuerySchema = z.strictObject({
  cursor: z.string().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20),
});
export type PageQuery = z.infer<typeof pageQuerySchema>;
