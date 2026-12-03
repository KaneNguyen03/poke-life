import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startApp } from '../../test/setup/app.js';
import { describePolicy } from '../common/policy.js';
import { RouteRegistry } from '../modules/http/routes.js';

interface Operation {
  'x-policy': string;
  parameters: { name: string; in: string; required: boolean; schema: unknown }[];
  requestBody?: {
    content: { 'application/json': { schema: { properties: Record<string, unknown> } } };
  };
  responses: Record<string, unknown>;
}
interface Document {
  openapi: string;
  paths: Record<string, Record<string, Operation>>;
}

describe('OpenAPI JSON through a public controller', () => {
  let app: INestApplication;
  let baseUrl: string;
  let document: Document;
  beforeAll(async () => {
    ({ app, baseUrl } = await startApp());
    const reply = await fetch(`${new URL(baseUrl).origin}/api/docs`);
    expect(reply.status).toBe(200);
    expect(reply.headers.get('content-type')).toContain('application/json');
    document = (await reply.json()) as Document;
  });
  afterAll(async () => {
    await app.close();
  });

  it('includes every registered route with its method and policy, including itself outside the prefix', () => {
    expect(document.openapi).toMatch(/^3\.1\./);
    const routes = app.get(RouteRegistry).routes();
    expect(Object.values(document.paths).flatMap(Object.keys)).toHaveLength(routes.length);
    for (const route of routes) {
      const path = (route.path === '/api/docs' ? route.path : `/api/v1${route.path}`).replace(
        /:(\w+)/g,
        '{$1}',
      );
      const operation = document.paths[path]?.[route.method.toLowerCase()];
      expect(operation).toBeDefined();
      expect(operation?.['x-policy']).toBe(
        route.declared[0] ? describePolicy(route.declared[0]) : undefined,
      );
      expect(operation?.responses.default).toMatchObject({
        content: {
          'application/problem+json': { schema: { $ref: '#/components/schemas/Problem' } },
        },
      });
    }
    expect(document.paths['/api/v1/api/docs']).toBeUndefined();
    expect(document.paths['/api/docs']?.get?.['x-policy']).toBe('public');
  });

  it.each([
    ['post', '/api/v1/bowls/quote', 'selection'],
    ['post', '/api/v1/admin/ingredients', 'kcalPerPortion'],
    ['patch', '/api/v1/admin/ingredients/{id}', 'maxPortions'],
    ['post', '/api/v1/admin/products', 'recipe'],
    ['patch', '/api/v1/admin/products/{id}', 'kcal'],
    ['patch', '/api/v1/admin/products/{id}/recipe', 'recipe'],
    ['post', '/api/v1/auth/login', 'email'],
    ['post', '/api/v1/auth/register', 'email'],
    ['post', '/api/v1/orders', 'expectedTotalVnd'],
    ['post', '/api/v1/admin/orders/{id}/transition', 'reason'],
  ])('documents %s %s body field %s from its contract', (method, path, field) => {
    const operation = document.paths[path]?.[method];
    const schema = operation?.requestBody?.content['application/json'].schema;
    expect(schema?.properties).toHaveProperty(field);
  });

  it.each(['/api/v1/auth/login', '/api/v1/auth/refresh', '/api/v1/auth/logout'])(
    'documents the required slot header for %s',
    (path) => {
      expect(document.paths[path]?.post?.parameters).toContainEqual(
        expect.objectContaining({
          name: 'X-Poke-Slot',
          in: 'header',
          required: true,
          schema: { type: 'string', enum: ['customer', 'admin'] },
        }),
      );
    },
  );

  it('documents the required Idempotency-Key header and the 200 replay for POST /orders only', () => {
    const withKey = Object.entries(document.paths).flatMap(([path, operations]) =>
      Object.entries(operations)
        .filter(([, operation]) => operation.parameters.some((p) => p.name === 'Idempotency-Key'))
        .map(([method]) => `${method} ${path}`),
    );
    expect(withKey).toEqual(['post /api/v1/orders']);
    expect(Object.keys(document.paths['/api/v1/orders']?.post?.responses ?? {})).toEqual([
      '200',
      '201',
      'default',
    ]);
    expect(document.paths['/api/v1/orders']?.post?.parameters).toContainEqual({
      name: 'Idempotency-Key',
      in: 'header',
      required: true,
      schema: { type: 'string', format: 'uuid' },
    });
  });

  it.each([
    ['post', '/api/v1/orders', 'authenticated'],
    ['get', '/api/v1/orders', 'owner(order)'],
    ['get', '/api/v1/orders/{id}', 'owner(order)'],
    ['post', '/api/v1/orders/{id}/cancel', 'owner(order)'],
    ['get', '/api/v1/admin/orders', 'admin'],
    ['post', '/api/v1/admin/orders/{id}/transition', 'admin'],
  ])('documents the order route %s %s with the policy %s', (method, path, policy) => {
    expect(document.paths[path]?.[method]?.['x-policy']).toBe(policy);
  });

  it('documents path and query schemas', () => {
    expect(document.paths['/api/v1/products/{slug}']?.get?.parameters).toEqual([
      expect.objectContaining({ name: 'slug', in: 'path', required: true }),
    ]);
    expect(document.paths['/api/v1/products']?.get?.parameters).toEqual([
      expect.objectContaining({ name: 'cursor', in: 'query', required: false }),
      expect.objectContaining({
        name: 'limit',
        in: 'query',
        schema: expect.objectContaining({ default: 50, maximum: 50 }) as object,
      }),
    ]);
  });
});
