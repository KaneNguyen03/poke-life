import {
  DELIVERY_FEE_VND,
  placeOrderBodySchema,
  type OrderLineInput,
  type PlaceOrderBody,
} from '@poke-life/contracts';
import { quoteLine, type Catalog } from '../cart/CartPage.js';
import type { CartLine } from '../cart/cart-store.js';
import { isVietnameseMobile, phoneForOrder } from './phone.js';

export interface CheckoutTotals {
  wholeCart: boolean;
  subtotalVnd: number;
  deliveryFeeVnd: number;
  totalVnd: number;
  totalKcal: number;
}

export interface ContactInput {
  paymentMethod: string;
  contactName: string;
  phone: string;
  address: string;
  note: string;
}

export const CONTACT_FIELDS = ['contactName', 'phone', 'address', 'note', 'paymentMethod'] as const;
export type ContactField = (typeof CONTACT_FIELDS)[number];
export type BodyIssue = ContactField | 'lines';

export type CheckoutBody = { ok: true; body: PlaceOrderBody } | { ok: false; issues: BodyIssue[] };

export function checkoutTotals(lines: readonly CartLine[], catalog: Catalog): CheckoutTotals {
  let wholeCart = true;
  let subtotalVnd = 0;
  let totalKcal = 0;
  for (const line of lines) {
    const quote = quoteLine(line, catalog);
    if (!quote.ok) {
      wholeCart = false;
      continue;
    }
    subtotalVnd += quote.priceVnd * line.quantity;
    totalKcal += quote.kcal * line.quantity;
  }
  return {
    wholeCart,
    subtotalVnd,
    deliveryFeeVnd: DELIVERY_FEE_VND,
    totalVnd: subtotalVnd + DELIVERY_FEE_VND,
    totalKcal,
  };
}

function orderLine(line: CartLine): OrderLineInput {
  if (line.kind === 'PRODUCT')
    return { kind: 'PRODUCT', productId: line.productId, quantity: line.quantity };
  return {
    kind: 'CUSTOM_BOWL',
    selection: line.selection.map(({ ingredientId, portions }) => ({ ingredientId, portions })),
    quantity: line.quantity,
  };
}

const isIssue = (key: unknown): key is BodyIssue =>
  key === 'lines' || CONTACT_FIELDS.some((field) => field === key);

export function checkoutBody(
  lines: readonly CartLine[],
  catalog: Catalog,
  contact: ContactInput,
): CheckoutBody {
  const totals = checkoutTotals(lines, catalog);
  if (!totals.wholeCart) return { ok: false, issues: ['lines'] };
  const note = contact.note.trim();
  const parsed = placeOrderBodySchema.safeParse({
    paymentMethod: contact.paymentMethod,
    contactName: contact.contactName,
    phone: phoneForOrder(contact.phone),
    address: contact.address,
    ...(note === '' ? {} : { note }),
    lines: lines.map(orderLine),
    expectedTotalVnd: totals.totalVnd,
  });
  const issues = new Set<BodyIssue>(isVietnameseMobile(contact.phone) ? [] : ['phone']);
  for (const issue of parsed.error?.issues ?? []) {
    const [key] = issue.path;
    issues.add(isIssue(key) ? key : 'lines');
  }
  if (parsed.success && issues.size === 0) return { ok: true, body: parsed.data };
  return { ok: false, issues: [...issues] };
}
