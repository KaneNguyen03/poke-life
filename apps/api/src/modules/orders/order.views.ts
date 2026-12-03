import type { OrderEventView, OrderView } from '@poke-life/contracts';
import type { Prisma } from '@prisma/client';

export const orderInclude = {
  lines: { orderBy: { id: 'asc' }, include: { ingredients: { orderBy: { ingredientId: 'asc' } } } },
  events: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
  payment: true,
} as const satisfies Prisma.OrderInclude;

export type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

function eventActor(actorId: string | null, ownerId: string): OrderEventView['by'] {
  if (actorId === null) return 'system';
  return actorId === ownerId ? 'owner' : 'admin';
}

export function toOrderView(row: OrderRow): OrderView {
  if (!row.payment) throw new Error(`Order ${row.id} has no payment`);
  return {
    id: row.id,
    number: row.number,
    status: row.status,
    paymentMethod: row.payment.method,
    paymentStatus: row.payment.status,
    subtotalVnd: row.subtotalVnd,
    deliveryFeeVnd: row.deliveryFeeVnd,
    totalVnd: row.totalVnd,
    totalKcal: row.totalKcal,
    contactName: row.contactName,
    phone: row.phone,
    address: row.address,
    note: row.note,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    lines: row.lines.map((line) => ({
      id: line.id,
      kind: line.kind,
      productId: line.productId,
      nameEn: line.nameEn,
      nameVi: line.nameVi,
      unitPriceVnd: line.unitPriceVnd,
      unitKcal: line.unitKcal,
      quantity: line.quantity,
      ingredients: line.ingredients.map(({ ingredientId, portions, kcalPerPortion, priceVnd }) => ({
        ingredientId,
        portions,
        kcalPerPortion,
        priceVnd,
      })),
    })),
    events: row.events.map((event) => ({
      from: event.from,
      to: event.to,
      by: eventActor(event.actorId, row.userId),
      reason: event.reason,
      at: event.createdAt.toISOString(),
    })),
  };
}
