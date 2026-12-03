import { simulatePaymentBodySchema, simulatePaymentParamsSchema } from '@poke-life/contracts';
import { zodDto } from '../../common/zod-dto.js';

export class SimulatePaymentParams extends zodDto(simulatePaymentParamsSchema) {}
export class SimulatePaymentBody extends zodDto(simulatePaymentBodySchema) {}
