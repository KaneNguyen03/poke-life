import { z } from 'zod';
import { INT4_MAX } from './catalog.js';
import { MAX_PAGE_SIZE } from './common.js';

/** `POST /orders` requires this header: a UUID the web makes once per checkout attempt (design §6.1). */
export const IDEMPOTENCY_KEY_HEADER = 'idempotency-key';

/** The flat delivery fee of every order, added to the subtotal by both the web and the API. */
export const DELIVERY_FEE_VND = 15_000;

export const MAX_ORDER_LINES = 20;
export const MAX_LINE_QUANTITY = 20;
export const MAX_BOWL_SELECTION = 20;

/** The order statuses of design §5.4, as in the `OrderStatus` enum of the schema. */
export const orderStatusSchema = z.enum([
  'AWAITING_PAYMENT',
  'PLACED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
]);
export type OrderStatusView = z.infer<typeof orderStatusSchema>;

export const paymentMethodSchema = z.enum(['CASH_ON_DELIVERY', 'SIMULATED_CARD']);
export type PaymentMethodView = z.infer<typeof paymentMethodSchema>;

/** The payment statuses of design §5.5, as in the `PaymentStatus` enum of the schema. */
export const paymentStatusSchema = z.enum(['PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED', 'VOIDED']);

const normalizedId = z.uuid().transform((id) => id.toLowerCase());

export const idempotencyKeySchema = normalizedId;

const quantity = z.int().min(1).max(MAX_LINE_QUANTITY);
const money = z.int().min(0).max(INT4_MAX);
const text = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((value) => !value.includes('\u0000'), 'Text cannot contain a NUL character.');

export const orderLineInputSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('PRODUCT'), productId: normalizedId, quantity }),
  z.strictObject({
    kind: z.literal('CUSTOM_BOWL'),
    selection: z
      .array(z.strictObject({ ingredientId: normalizedId, portions: z.int() }))
      .max(MAX_BOWL_SELECTION),
    quantity,
  }),
]);
export type OrderLineInput = z.infer<typeof orderLineInputSchema>;

/** `POST /orders`. The API recomputes every price; `expectedTotalVnd` is the total the client showed. */
export const placeOrderBodySchema = z.strictObject({
  paymentMethod: paymentMethodSchema,
  contactName: text(1, 100),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ]{8,20}$/),
  address: text(1, 300),
  note: text(0, 500).optional(),
  lines: z.array(orderLineInputSchema).min(1).max(MAX_ORDER_LINES),
  expectedTotalVnd: money,
});
export type PlaceOrderBody = z.infer<typeof placeOrderBodySchema>;

/** `GET /orders`: newest first; `cursor` is the last `number` of the previous page. */
export const orderPageQuerySchema = z.strictObject({
  cursor: z.coerce.number().int().min(1).max(INT4_MAX).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(MAX_PAGE_SIZE),
});
export type OrderPageQuery = z.infer<typeof orderPageQuerySchema>;

export const adminOrderPageQuerySchema = orderPageQuerySchema.extend({
  status: orderStatusSchema.optional(),
});
export type AdminOrderPageQuery = z.infer<typeof adminOrderPageQuerySchema>;

/** `POST /admin/orders/:id/transition`. A cancel from OUT_FOR_DELIVERY needs a `reason`. */
export const transitionBodySchema = z.strictObject({
  to: orderStatusSchema,
  reason: text(0, 500).optional(),
});
export type TransitionBody = z.infer<typeof transitionBodySchema>;

/** The server's totals, also sent with `409 CART_STALE` so the customer can confirm them. */
export const orderTotalsSchema = z.strictObject({
  subtotalVnd: z.int(),
  deliveryFeeVnd: z.int(),
  totalVnd: z.int(),
  totalKcal: z.int(),
});
export type OrderTotals = z.infer<typeof orderTotalsSchema>;

/** Who moved the order: the system (on create, payments, expiry), its owner, or an admin. */
export const orderEventActorSchema = z.enum(['system', 'owner', 'admin']);

export const orderEventSchema = z.strictObject({
  from: orderStatusSchema.nullable(),
  to: orderStatusSchema,
  by: orderEventActorSchema,
  reason: z.string().nullable(),
  at: z.iso.datetime(),
});
export type OrderEventView = z.infer<typeof orderEventSchema>;

/** Snapshots taken when the order was placed; a later catalog edit does not change them. */
export const orderLineSchema = z.strictObject({
  id: z.uuid(),
  kind: z.enum(['PRODUCT', 'CUSTOM_BOWL']),
  productId: z.uuid().nullable(),
  nameEn: z.string(),
  nameVi: z.string(),
  unitPriceVnd: z.int(),
  unitKcal: z.int(),
  quantity: z.int(),
  ingredients: z.array(
    z.strictObject({
      ingredientId: z.uuid(),
      portions: z.int(),
      kcalPerPortion: z.int(),
      priceVnd: z.int(),
    }),
  ),
});
export type OrderLineView = z.infer<typeof orderLineSchema>;

/** Every order route answers with this view, or a list of it. */
export const orderSchema = orderTotalsSchema.extend({
  id: z.uuid(),
  number: z.int(),
  status: orderStatusSchema,
  paymentMethod: paymentMethodSchema,
  paymentStatus: paymentStatusSchema,
  contactName: z.string(),
  phone: z.string(),
  address: z.string(),
  note: z.string().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  lines: z.array(orderLineSchema),
  events: z.array(orderEventSchema),
});
export type OrderView = z.infer<typeof orderSchema>;
