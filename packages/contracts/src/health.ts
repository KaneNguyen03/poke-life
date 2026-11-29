import { z } from 'zod';

/** Response of `GET /api/v1/healthz`: the process is up. */
export const healthResponseSchema = z.strictObject({ status: z.literal('ok') });

export type HealthResponse = z.infer<typeof healthResponseSchema>;
