import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query } from '@nestjs/common';
import type { OrderView } from '@poke-life/contracts';
import { CurrentActor, type Actor } from '../../common/actor.js';
import { Policy } from '../../common/policy.js';
import { RateLimit } from '../http/rate-limit.decorator.js';
import { AdminOrderPageQuery, OrderIdParams, TransitionBody } from './orders.dto.js';
import { OrdersService } from './orders.service.js';

@Controller('admin/orders')
export class AdminOrdersController {
  constructor(@Inject(OrdersService) private readonly orders: OrdersService) {}

  @Get()
  @Policy.admin()
  list(@CurrentActor() actor: Actor, @Query() query: AdminOrderPageQuery): Promise<OrderView[]> {
    return this.orders.adminOrders(actor, query);
  }

  @Post(':id/transition')
  @HttpCode(200)
  @Policy.admin()
  @RateLimit('writes')
  transition(
    @CurrentActor() actor: Actor,
    @Param() params: OrderIdParams,
    @Body() body: TransitionBody,
  ): Promise<OrderView> {
    return this.orders.transitionAsAdmin(actor, params.id, body);
  }
}
