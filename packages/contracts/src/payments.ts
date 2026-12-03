import { z } from 'zod';

/** Route params of `POST /payments/:orderId/simulate`. */
export const simulatePaymentParamsSchema = z.strictObject({ orderId: z.uuid() });
export type SimulatePaymentParams = z.infer<typeof simulatePaymentParamsSchema>;

/** What the simulated card provider answers (design §5.5): `succeed` pays, `decline` refuses. */
export const simulatePaymentBodySchema = z.strictObject({
  outcome: z.enum(['succeed', 'decline']),
});
export type SimulatePaymentBody = z.infer<typeof simulatePaymentBodySchema>;
