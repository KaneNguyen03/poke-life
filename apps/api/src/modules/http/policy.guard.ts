import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ACTOR_RESOLVER, setActor, type ActorResolver } from '../../common/actor.js';
import { AppError } from '../../common/app-error.js';
import { POLICY_METADATA, type RoutePolicy } from '../../common/policy.js';

/**
 * Applies the route's policy (design §6.3). Ownership itself is checked inside the query. Socket
 * events pass: the realtime handshake authenticates the socket once, and the gateway's own table
 * (`SOCKET_EVENT_POLICIES`) says who may send each event.
 */
@Injectable()
export class PolicyGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(ACTOR_RESOLVER) private readonly actors: ActorResolver,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() === 'ws') return true;
    const policy = this.reflector.getAllAndOverride<RoutePolicy | undefined>(POLICY_METADATA, [
      context.getHandler(),
      context.getClass(),
    ]);
    // The boot check makes this unreachable; fail closed anyway.
    if (!policy) throw new AppError('INTERNAL', 'The route declares no policy.');

    const request = context.switchToHttp().getRequest<object>();
    const actor = await this.actors.resolve(request);
    setActor(request, actor);
    if (policy.kind === 'public') return true;
    if (!actor) throw new AppError('UNAUTHENTICATED', 'Sign in to use this route.');
    if (policy.kind !== 'admin') return true;
    if (actor.role !== 'ADMIN') throw new AppError('FORBIDDEN', 'This route is for admins.');
    if (policy.real && actor.sandboxId !== null)
      throw new AppError('DEMO_READ_ONLY', 'Demo admins cannot change the catalog.');
    return true;
  }
}
