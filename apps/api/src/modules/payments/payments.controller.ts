import { Body, Controller, HttpCode, Inject, Param, Post } from '@nestjs/common';
import type { OrderView } from '@poke-life/contracts';
import { CurrentActor, type Actor } from '../../common/actor.js';
import { Policy } from '../../common/policy.js';
import { RateLimit } from '../http/rate-limit.decorator.js';
import { SimulatePaymentBody, SimulatePaymentParams } from './payments.dto.js';
import { PaymentsService } from './payments.service.js';

@Controller('payments')
export class PaymentsController {
  constructor(@Inject(PaymentsService) private readonly payments: PaymentsService) {}

  @Post(':orderId/simulate')
  @HttpCode(200)
  @Policy.owner('order')
  @RateLimit('writes')
  simulate(
    @CurrentActor() actor: Actor,
    @Param() params: SimulatePaymentParams,
    @Body() body: SimulatePaymentBody,
  ): Promise<OrderView> {
    return this.payments.simulate(actor, params.orderId, body.outcome);
  }
}
