import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { RouteRegistry, type RouteInfo } from './routes.js';

export class RoutePolicyError extends Error {
  constructor(readonly routes: RouteInfo[]) {
    const lines = routes.map(
      (route) =>
        `  ${route.method} ${route.path} (${route.handler}): ` +
        (route.declared.length === 0 ? 'no policy' : `${route.declared.length} policies`),
    );
    super(
      `Every route must declare exactly one policy (design §6.3). Fix these routes:\n${lines.join('\n')}`,
    );
    this.name = 'RoutePolicyError';
  }
}

/** Stops the boot when any route declares no policy, or more than one (design §6.3). */
@Injectable()
export class PolicyBootCheck implements OnModuleInit {
  constructor(@Inject(RouteRegistry) private readonly registry: RouteRegistry) {}

  onModuleInit(): void {
    const bad = this.registry.routes().filter((route) => route.declared.length !== 1);
    if (bad.length > 0) throw new RoutePolicyError(bad);
  }
}
