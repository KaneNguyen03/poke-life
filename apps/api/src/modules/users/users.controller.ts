import { Body, Controller, Get, Inject, Patch } from '@nestjs/common';
import { patchMeBodySchema, type MeResponse } from '@poke-life/contracts';
import { CurrentActor, type Actor } from '../../common/actor.js';
import { AppError } from '../../common/app-error.js';
import { Policy } from '../../common/policy.js';
import { zodDto } from '../../common/zod-dto.js';
import { RateLimit } from '../http/rate-limit.decorator.js';
import { toMe, UsersService } from './users.service.js';

class PatchMeBody extends zodDto(patchMeBodySchema) {}

/** `GET/PATCH /me`: the caller's own profile (design §6.4). */
@Controller('me')
@Policy.authenticated()
export class MeController {
  constructor(@Inject(UsersService) private readonly users: UsersService) {}

  @Get()
  async get(@CurrentActor() actor: Actor): Promise<MeResponse> {
    const user = await this.users.findById(actor.userId);
    if (!user) throw new AppError('UNAUTHENTICATED', 'This account no longer exists.');
    return toMe(user);
  }

  @Patch()
  @RateLimit('writes')
  async patch(@CurrentActor() actor: Actor, @Body() body: PatchMeBody): Promise<MeResponse> {
    return toMe(await this.users.updateProfile(actor.userId, body));
  }
}
