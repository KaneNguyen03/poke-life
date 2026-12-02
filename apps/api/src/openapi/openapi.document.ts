import { RequestMethod } from '@nestjs/common';
import {
  HTTP_CODE_METADATA,
  PARAMTYPES_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants.js';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum.js';
import { PROBLEM_CONTENT_TYPE, problemSchema } from '@poke-life/contracts';
import { z } from 'zod';
import { API_PREFIX } from '../app.setup.js';
import { describePolicy } from '../common/policy.js';
import { schemaOf } from '../common/zod-dto.js';
import type { RouteInfo } from '../modules/http/routes.js';
import { UNPREFIXED_ROUTES } from './openapi.routes.js';

type JsonSchema = Record<string, unknown>;

interface Inputs {
  body?: JsonSchema;
  query?: JsonSchema;
  path?: JsonSchema;
}

const INPUT_LOCATIONS = new Map<string, keyof Inputs>([
  [String(RouteParamtypes.BODY), 'body'],
  [String(RouteParamtypes.QUERY), 'query'],
  [String(RouteParamtypes.PARAM), 'path'],
]);
const SLOT_HEADER_ROUTES = new Set([
  'AuthController.login',
  'AuthController.refresh',
  'AuthController.logout',
]);
const IDEMPOTENCY_KEY_ROUTES = new Set(['OrdersController.place']);

function jsonSchema(schema: z.ZodType): JsonSchema {
  const json: JsonSchema = z.toJSONSchema(schema, { io: 'input' });
  delete json.$schema;
  return json;
}

function inputsOf(route: RouteInfo): Inputs {
  const args = (Reflect.getMetadata(ROUTE_ARGS_METADATA, route.controller, route.methodName) ??
    {}) as Record<string, { index: number; data?: unknown }>;
  const types = (Reflect.getMetadata(
    PARAMTYPES_METADATA,
    route.controller.prototype as object,
    route.methodName,
  ) ?? []) as unknown[];
  const inputs: Inputs = {};
  for (const [key, arg] of Object.entries(args)) {
    const location = INPUT_LOCATIONS.get(key.split(':')[0] ?? '');
    const schema = schemaOf(types[arg.index]);
    if (location && arg.data === undefined && schema) inputs[location] = jsonSchema(schema);
  }
  return inputs;
}

function parameters(schema: JsonSchema | undefined, location: 'query' | 'path') {
  const properties = (schema?.properties ?? {}) as Record<string, JsonSchema>;
  const required = new Set((schema?.required ?? []) as string[]);
  return Object.entries(properties).map(([name, property]) => ({
    name,
    in: location,
    required: location === 'path' || required.has(name),
    schema: property,
  }));
}

function successStatus(route: RouteInfo): number {
  const handler = (route.controller.prototype as Record<string, unknown>)[route.methodName];
  const declared = Reflect.getMetadata(HTTP_CODE_METADATA, handler as object) as number | undefined;
  return declared ?? (route.method === 'POST' ? 201 : 200);
}

export function documentPath(route: RouteInfo): string {
  const unprefixed = UNPREFIXED_ROUTES.some(
    (excluded) =>
      `/${excluded.path}` === route.path && RequestMethod[excluded.method] === route.method,
  );
  const full = unprefixed ? route.path : `/${API_PREFIX}${route.path}`;
  return full.replace(/:(\w+)/g, '{$1}');
}

function operation(route: RouteInfo) {
  const inputs = inputsOf(route);
  const [policy] = route.declared;
  return {
    operationId: route.handler,
    ...(policy ? { 'x-policy': describePolicy(policy) } : {}),
    parameters: [
      ...parameters(inputs.path, 'path'),
      ...parameters(inputs.query, 'query'),
      ...(SLOT_HEADER_ROUTES.has(route.handler)
        ? [
            {
              name: 'X-Poke-Slot',
              in: 'header',
              required: true,
              schema: { type: 'string', enum: ['customer', 'admin'] },
            },
          ]
        : []),
      ...(IDEMPOTENCY_KEY_ROUTES.has(route.handler)
        ? [
            {
              name: 'Idempotency-Key',
              in: 'header',
              required: true,
              schema: { type: 'string', format: 'uuid' },
            },
          ]
        : []),
    ],
    ...(inputs.body
      ? {
          requestBody: { required: true, content: { 'application/json': { schema: inputs.body } } },
        }
      : {}),
    responses: {
      [successStatus(route)]: { description: 'Success' },
      ...(IDEMPOTENCY_KEY_ROUTES.has(route.handler)
        ? { 200: { description: 'Replay: the order first placed with this key and body' } }
        : {}),
      default: {
        description: 'Problem details (RFC 9457)',
        content: { [PROBLEM_CONTENT_TYPE]: { schema: { $ref: '#/components/schemas/Problem' } } },
      },
    },
  };
}

export function openApiDocument(routes: RouteInfo[]) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const route of routes) {
    const path = documentPath(route);
    paths[path] = { ...paths[path], [route.method.toLowerCase()]: operation(route) };
  }
  return {
    openapi: '3.1.0',
    info: { title: 'Poke Life API', version: '1' },
    paths,
    components: { schemas: { Problem: jsonSchema(problemSchema) } },
  };
}
