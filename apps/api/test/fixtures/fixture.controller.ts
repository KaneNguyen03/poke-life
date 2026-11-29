import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { idParamsSchema, pageQuerySchema } from '@poke-life/contracts';
import { z } from 'zod';
import { CurrentActor, type Actor } from '../../src/common/actor.js';
import { AppError } from '../../src/common/app-error.js';
import { Policy } from '../../src/common/policy.js';
import { zodDto } from '../../src/common/zod-dto.js';
import { RateLimit } from '../../src/modules/http/rate-limit.decorator.js';
import { ACTORS } from '../authz/actors.js';

// Test-only routes that exercise every part of the HTTP foundation. No product routes exist yet.

class IdParams extends zodDto(idParamsSchema) {}
class PageQuery extends zodDto(pageQuerySchema) {}
class EchoBody extends zodDto(z.strictObject({ name: z.string().min(1), qty: z.int().min(1) })) {}

/** One note, owned by customer A. */
export const NOTE_ID = '00000000-0000-4000-8000-00000000000a';
const NOTES = [{ id: NOTE_ID, userId: ACTORS.customerA.userId, text: 'A’s note' }];

@Controller('fixture')
export class FixtureController {
  /** Counted under the sign-in limit (10 per minute per client IP). */
  @Get('limited')
  @Policy.public()
  @RateLimit('signIn')
  limited(): { ok: true } {
    return { ok: true };
  }

  @Post('echo')
  @Policy.public()
  echo(@Body() body: EchoBody): EchoBody {
    return body;
  }

  @Get('page')
  @Policy.public()
  page(@Query() query: PageQuery): PageQuery {
    return query;
  }

  @Get('me')
  @Policy.authenticated()
  me(@CurrentActor() actor: Actor): { userId: string } {
    return { userId: actor.userId };
  }

  /** Ownership is checked in the lookup itself, so another user's note is a 404 (design §6.3). */
  @Get('notes/:id')
  @Policy.owner('note')
  note(@CurrentActor() actor: Actor, @Param() params: IdParams): { text: string } {
    const note = NOTES.find((n) => n.id === params.id && n.userId === actor.userId);
    if (!note) throw new AppError('NOT_FOUND', 'No such note.');
    return { text: note.text };
  }

  @Get('admin')
  @Policy.admin()
  admin(): { ok: true } {
    return { ok: true };
  }

  @Post('catalog')
  @Policy.admin({ real: true })
  catalogWrite(): { ok: true } {
    return { ok: true };
  }
}
