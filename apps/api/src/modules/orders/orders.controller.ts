import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { IDEMPOTENCY_KEY_HEADER, idempotencyKeySchema, type OrderView } from '@poke-life/contracts';
import { CurrentActor, type Actor } from '../../common/actor.js';
import { AppError } from '../../common/app-error.js';
import { Policy } from '../../common/policy.js';
import { RateLimit } from '../http/rate-limit.decorator.js';
import { OrderIdParams, OrderPageQuery, PlaceOrderBody } from './orders.dto.js';
import { OrdersService } from './orders.service.js';

function idempotencyKeyOf(request: IncomingMessage): string {
  const parsed = idempotencyKeySchema.safeParse(request.headers[IDEMPOTENCY_KEY_HEADER]);
  if (parsed.success) return parsed.data;
  throw new AppError('VALIDATION_FAILED', 'Idempotency-Key must be a UUID.', {
    errors: [{ path: `headers.${IDEMPOTENCY_KEY_HEADER}`, code: 'invalid_value' }],
  });
}

@Controller('orders')
export class OrdersController {
  constructor(@Inject(OrdersService) private readonly orders: OrdersService) {}

  @Post()
  @Policy.authenticated()
  @RateLimit('writes')
  async place(
    @CurrentActor() actor: Actor,
    @Req() request: IncomingMessage,
    @Body() body: PlaceOrderBody,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<OrderView> {
    const { order, created } = await this.orders.place(actor, idempotencyKeyOf(request), body);
    response.statusCode = created ? 201 : 200;
    return order;
  }

  @Get()
  @Policy.owner('order')
  list(@CurrentActor() actor: Actor, @Query() query: OrderPageQuery): Promise<OrderView[]> {
    return this.orders.ownerOrders(actor, query);
  }

  @Get(':id')
  @Policy.owner('order')
  get(@CurrentActor() actor: Actor, @Param() params: OrderIdParams): Promise<OrderView> {
    return this.orders.ownerOrder(actor, params.id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @Policy.owner('order')
  @RateLimit('writes')
  cancel(@CurrentActor() actor: Actor, @Param() params: OrderIdParams): Promise<OrderView> {
    return this.orders.cancelAsOwner(actor, params.id);
  }
}
