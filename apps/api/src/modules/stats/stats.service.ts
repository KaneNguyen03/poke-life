import { Inject, Injectable } from '@nestjs/common';
import type { RankedView, StatsQuery, StatsView } from '@poke-life/contracts';
import { Prisma } from '@prisma/client';
import type { Actor } from '../../common/actor.js';
import { scopeFor } from '../demo/scope.js';
import { PrismaService } from '../prisma/prisma.service.js';

const LOCAL_DAY = Prisma.sql`(o.created_at AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Ho_Chi_Minh')::date`;

function scopeSql(actor: Actor): Prisma.Sql {
  const { sandboxId } = scopeFor(actor, 'read');
  if (sandboxId === undefined) return Prisma.sql`TRUE`;
  const ids = typeof sandboxId === 'string' ? [sandboxId] : sandboxId.in;
  return Prisma.sql`o.sandbox_id = ANY(${ids}::uuid[])`;
}

@Injectable()
export class StatsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async stats(actor: Actor, { from, to }: StatsQuery): Promise<StatsView> {
    const orders = Prisma.sql`${scopeSql(actor)}
      AND o.created_at >= (${from}::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'UTC'
      AND o.created_at < ((${to}::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'UTC'`;
    const delivered = Prisma.sql`o.status = 'DELIVERED' AND ${orders}`;
    const [revenueByDay, statuses, [average], topProducts, topIngredients, [bowls]] =
      await this.prisma.$transaction(
        [
          this.prisma.$queryRaw<{ day: string; revenueVnd: bigint }[]>`
            SELECT d.day::date::text AS day, COALESCE(sum(o.total_vnd), 0)::int8 AS "revenueVnd"
            FROM generate_series(${from}::date, ${to}::date, interval '1 day') AS d(day)
            LEFT JOIN orders o ON ${delivered} AND ${LOCAL_DAY} = d.day::date
            GROUP BY d.day ORDER BY d.day`,
          this.prisma.$queryRaw<{ status: string; count: number }[]>`
            SELECT s.status::text AS status, count(o.id)::int AS count
            FROM unnest(enum_range(NULL::"OrderStatus")) AS s(status)
            LEFT JOIN orders o ON o.status = s.status AND ${orders}
            GROUP BY s.status`,
          this.prisma.$queryRaw<{ vnd: number | null }[]>`
            SELECT round(avg(o.total_vnd))::int AS vnd FROM orders o WHERE ${delivered}`,
          this.prisma.$queryRaw<RankedView[]>`
            SELECT p.id, p.name_en AS "nameEn", p.name_vi AS "nameVi", sum(l.quantity)::int AS count
            FROM orders o
            JOIN order_lines l ON l.order_id = o.id
            JOIN products p ON p.id = l.product_id
            WHERE ${delivered}
            GROUP BY p.id ORDER BY count DESC, p.name_en LIMIT 5`,
          this.prisma.$queryRaw<RankedView[]>`
            SELECT i.id, i.name_en AS "nameEn", i.name_vi AS "nameVi",
              sum(li.portions * l.quantity)::int AS count
            FROM orders o
            JOIN order_lines l ON l.order_id = o.id AND l.kind = 'CUSTOM_BOWL'
            JOIN order_line_ingredients li ON li.order_line_id = l.id
            JOIN ingredients i ON i.id = li.ingredient_id
            WHERE ${delivered}
            GROUP BY i.id ORDER BY count DESC, i.name_en LIMIT 5`,
          this.prisma.$queryRaw<{ kcal: number | null }[]>`
            SELECT round(sum(l.unit_kcal * l.quantity)::numeric / sum(l.quantity))::int AS kcal
            FROM orders o
            JOIN order_lines l ON l.order_id = o.id AND l.kind = 'CUSTOM_BOWL'
            WHERE ${delivered}`,
        ],
        { isolationLevel: 'RepeatableRead' },
      );
    return {
      revenueByDay: revenueByDay.map(({ day, revenueVnd }) => ({
        day,
        revenueVnd: Number(revenueVnd),
      })),
      ordersByStatus: Object.fromEntries(
        statuses.map(({ status, count }) => [status, count]),
      ) as StatsView['ordersByStatus'],
      averageOrderVnd: average?.vnd ?? null,
      topProducts,
      topIngredients,
      averageBowlKcal: bowls?.kcal ?? null,
    };
  }
}
