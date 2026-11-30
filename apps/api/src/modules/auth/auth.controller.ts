import type { IncomingMessage, ServerResponse } from 'node:http';
import { Body, Controller, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import {
  CSRF_HEADER,
  CSRF_HEADER_VALUE,
  loginBodySchema,
  registerBodySchema,
  SLOT_COOKIES,
  SLOT_HEADER,
  slotSchema,
  type SessionResponse,
  type Slot,
} from '@poke-life/contracts';
import { AppError } from '../../common/app-error.js';
import { Policy } from '../../common/policy.js';
import { zodDto } from '../../common/zod-dto.js';
import { AppConfig } from '../config/app-config.js';
import { RateLimit } from '../http/rate-limit.decorator.js';
import { AuthService, type IssuedSession } from './auth.service.js';
import { readCookie, setSlotCookie } from './cookies.js';

class RegisterBody extends zodDto(registerBodySchema) {}
class LoginBody extends zodDto(loginBodySchema) {}

/** The slot named by `X-Poke-Slot`; 400 when it is missing or unknown. */
function slotOf(request: IncomingMessage): Slot {
  const parsed = slotSchema.safeParse(request.headers[SLOT_HEADER]);
  if (parsed.success) return parsed.data;
  throw new AppError('VALIDATION_FAILED', 'X-Poke-Slot must be customer or admin.', {
    errors: [{ path: `headers.${SLOT_HEADER}`, code: 'invalid_value' }],
  });
}

/** Session lifecycle per slot (design §6.2). All four routes are public; refresh and logout use the cookie. */
@Controller('auth')
@Policy.public()
export class AuthController {
  private readonly origins: ReadonlySet<string>;

  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(AppConfig) config: AppConfig,
  ) {
    this.origins = new Set(config.env.WEB_ORIGINS);
  }

  @Post('register')
  @RateLimit('signIn')
  async register(
    @Body() body: RegisterBody,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<SessionResponse> {
    return this.send(response, 'customer', await this.auth.register(body));
  }

  @Post('login')
  @HttpCode(200)
  @RateLimit('signIn')
  async login(
    @Req() request: IncomingMessage,
    @Body() body: LoginBody,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<SessionResponse> {
    const slot = slotOf(request);
    return this.send(response, slot, await this.auth.login(slot, body));
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<SessionResponse> {
    const slot = this.cookieRouteSlot(request);
    const presented = readCookie(request, SLOT_COOKIES[slot]);
    try {
      return this.send(response, slot, await this.auth.refresh(slot, presented));
    } catch (error) {
      // A race keeps the cookie: the other request's response carries the new one.
      if (!(error instanceof AppError && error.code === 'REFRESH_RACE') && presented !== undefined)
        setSlotCookie(response, slot, null);
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<void> {
    const slot = this.cookieRouteSlot(request);
    await this.auth.logout(readCookie(request, SLOT_COOKIES[slot]));
    setSlotCookie(response, slot, null);
  }

  /** CSRF (design §6.2): the cookie routes need an allowlisted `Origin` and `X-Requested-With`. */
  private cookieRouteSlot(request: IncomingMessage): Slot {
    const origin = request.headers.origin;
    if (
      request.headers[CSRF_HEADER] !== CSRF_HEADER_VALUE ||
      typeof origin !== 'string' ||
      !this.origins.has(origin)
    )
      throw new AppError('FORBIDDEN', 'This request must come from the poke-life web app.');
    return slotOf(request);
  }

  private send(response: ServerResponse, slot: Slot, session: IssuedSession): SessionResponse {
    setSlotCookie(response, slot, session.refreshToken);
    return session.body;
  }
}
