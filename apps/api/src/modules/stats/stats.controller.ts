import { Controller, Get, Inject, Query } from '@nestjs/common';
import { statsQuerySchema, type StatsView } from '@poke-life/contracts';
import { CurrentActor, type Actor } from '../../common/actor.js';
import { Policy } from '../../common/policy.js';
import { zodDto } from '../../common/zod-dto.js';
import { StatsService } from './stats.service.js';

class StatsQuery extends zodDto(statsQuerySchema) {}

@Controller('admin/stats')
export class StatsController {
  constructor(@Inject(StatsService) private readonly stats: StatsService) {}

  @Get()
  @Policy.admin()
  get(@CurrentActor() actor: Actor, @Query() query: StatsQuery): Promise<StatsView> {
    return this.stats.stats(actor, query);
  }
}
