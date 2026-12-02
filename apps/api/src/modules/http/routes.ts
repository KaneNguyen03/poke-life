import { Inject, Injectable, RequestMethod, type Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { DiscoveryService, MetadataScanner } from '@nestjs/core';
import { POLICY_METADATA, type RoutePolicy } from '../../common/policy.js';

export interface RouteInfo {
  /** For example `GET`. */
  method: string;
  /** Path below the global prefix, for example `/orders/:id`. */
  path: string;
  /** `Controller.handler`, to name the route in errors. */
  handler: string;
  controller: Type;
  methodName: string;
  /** Policies declared on the handler and on its controller; exactly one must be set. */
  declared: RoutePolicy[];
}

function paths(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  return [typeof value === 'string' ? value : ''];
}

function join(...parts: string[]): string {
  const joined = parts
    .flatMap((part) => part.split('/'))
    .filter(Boolean)
    .join('/');
  return `/${joined}`;
}

/** Every HTTP route of the given controllers, with the policies it declares. */
export function routesOf(controllers: Type[], scanner: MetadataScanner): RouteInfo[] {
  const routes: RouteInfo[] = [];
  for (const controller of controllers) {
    const prototype = controller.prototype as Record<string, unknown>;
    const classPolicy = Reflect.getMetadata(POLICY_METADATA, controller) as RoutePolicy | undefined;
    for (const name of scanner.getAllMethodNames(prototype)) {
      const handler = prototype[name];
      if (typeof handler !== 'function') continue;
      const routePath: unknown = Reflect.getMetadata(PATH_METADATA, handler);
      if (routePath === undefined) continue;
      const method = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod;
      const methodPolicy = Reflect.getMetadata(POLICY_METADATA, handler) as RoutePolicy | undefined;
      const declared = [methodPolicy, classPolicy].filter((p) => p !== undefined);
      for (const base of paths(Reflect.getMetadata(PATH_METADATA, controller))) {
        for (const sub of paths(routePath)) {
          routes.push({
            method: RequestMethod[method],
            path: join(base, sub),
            handler: `${controller.name}.${name}`,
            controller,
            methodName: name,
            declared,
          });
        }
      }
    }
  }
  return routes;
}

/** The app's routes, read from Nest's metadata. The boot check and the authorization matrix use it. */
@Injectable()
export class RouteRegistry {
  constructor(
    @Inject(DiscoveryService) private readonly discovery: DiscoveryService,
    @Inject(MetadataScanner) private readonly scanner: MetadataScanner,
  ) {}

  routes(): RouteInfo[] {
    const controllers = this.discovery
      .getControllers()
      .map((wrapper) => wrapper.metatype)
      .filter((metatype): metatype is Type => typeof metatype === 'function');
    return routesOf([...new Set(controllers)], this.scanner);
  }
}
