import { Controller, Get, Module, Param, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { problemSchema } from '@poke-life/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FixtureModule } from '../../../test/fixtures/fixture.module.js';
import { AnonymousActorsModule, startApp } from '../../../test/setup/app.js';
import { Policy } from '../../common/policy.js';
import { HttpModule } from './http.module.js';

// The fixture routes run through the real HTTP module; no database is needed.

/** Routes that must fail closed: a parameter with no schema, and an unexpected error. */
@Controller('broken')
@Policy.public()
class BrokenController {
  @Get('param/:id')
  param(@Param('id') id: string): string {
    return id;
  }

  @Get('throws')
  throws(): never {
    throw new Error('password=hunter2 host=db.internal');
  }
}

@Module({ controllers: [BrokenController] })
class BrokenModule {}

async function problemOf(response: Response) {
  expect(response.headers.get('content-type')).toMatch(/^application\/problem\+json/);
  return problemSchema.parse(await response.json());
}

describe('validation and errors', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    ({ app, baseUrl } = await startApp({
      imports: [HttpModule, AnonymousActorsModule, FixtureModule, BrokenModule],
    }));
  });

  afterAll(async () => {
    await app.close();
  });

  const post = (body: string) =>
    fetch(`${baseUrl}/fixture/echo`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    });

  it('returns the parsed body', async () => {
    const response = await post('{"name":"bowl","qty":2}');
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ name: 'bowl', qty: 2 });
  });

  it('rejects an unknown body key with 400 VALIDATION_FAILED at its path [v1:S4]', async () => {
    const response = await post('{"name":"bowl","qty":2,"role":"ADMIN"}');
    expect(response.status).toBe(400);
    expect(await problemOf(response)).toMatchObject({
      status: 400,
      code: 'VALIDATION_FAILED',
      errors: [{ path: 'role', code: 'unrecognized_keys' }],
    });
  });

  it('validates the query string and applies its defaults', async () => {
    expect(await (await fetch(`${baseUrl}/fixture/page`)).json()).toEqual({ limit: 20 });
    const response = await fetch(`${baseUrl}/fixture/page?limit=51`);
    expect((await problemOf(response)).errors).toEqual([{ path: 'limit', code: 'too_big' }]);
  });

  it('answers malformed JSON with a fixed detail and no parser text', async () => {
    for (const body of ['{"name":', 'null', '{"a":1,}']) {
      const response = await post(body);
      expect(response.status).toBe(400);
      const problem = await problemOf(response);
      expect(problem).toMatchObject({
        code: 'BAD_REQUEST',
        detail: 'The request could not be read.',
      });
      expect(JSON.stringify(problem)).not.toMatch(/JSON|token|null/i);
    }
    const tooLarge = await post(JSON.stringify({ name: 'x'.repeat(200_000), qty: 1 }));
    expect(await problemOf(tooLarge)).toMatchObject({
      status: 413,
      code: 'PAYLOAD_TOO_LARGE',
      detail: 'The request body is too large.',
    });
  });

  it('fails closed with 500 on a parameter that has no schema [v1:S4]', async () => {
    const response = await fetch(`${baseUrl}/broken/param/anything`);
    expect(response.status).toBe(500);
    expect(await problemOf(response)).toMatchObject({ code: 'INTERNAL' });
  });

  it('never returns the message of an unexpected error', async () => {
    const response = await fetch(`${baseUrl}/broken/throws`);
    const text = await response.clone().text();
    expect(await problemOf(response)).toMatchObject({
      status: 500,
      code: 'INTERNAL',
      detail: 'An unexpected error occurred.',
    });
    expect(text).not.toMatch(/hunter2|db\.internal/);
  });

  it('answers unknown routes and policy failures with problem+json [v1:M3]', async () => {
    expect(await problemOf(await fetch(`${baseUrl}/nope`))).toMatchObject({
      code: 'NOT_FOUND',
      detail: 'No route matches this request.',
    });
    expect(await problemOf(await fetch(`${baseUrl}/fixture/me`))).toMatchObject({
      status: 401,
      code: 'UNAUTHENTICATED',
    });
  });
});

describe('rate limits by client IP', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    ({ app, baseUrl } = await startApp({
      imports: [HttpModule, AnonymousActorsModule, FixtureModule],
      env: { TRUSTED_PROXY_IPS: ['127.0.0.1'] },
    }));
  });

  afterAll(async () => {
    await app.close();
  });

  const call = (ip: string) =>
    fetch(`${baseUrl}/fixture/limited`, { headers: { 'cf-connecting-ip': ip } });

  it('gives the 11th call in a minute 429, and does not limit another client IP', async () => {
    for (let i = 1; i <= 10; i++) expect((await call('198.51.100.1')).status).toBe(200);
    const limited = await call('198.51.100.1');
    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after')).toMatch(/^\d+$/);
    expect(await problemOf(limited)).toMatchObject({ code: 'RATE_LIMITED' });
    expect((await call('198.51.100.2')).status).toBe(200);
  });

  it('counts every address of one IPv6 /64 together, and not another /64', async () => {
    for (let i = 1; i <= 10; i++)
      expect((await call(`2001:db8:1:2::${i.toString(16)}`)).status).toBe(200);
    expect((await call('2001:db8:1:2:ffff::1')).status).toBe(429);
    expect((await call('2001:db8:1:3::1')).status).toBe(200);
  });
});

describe('policy boot check', () => {
  @Controller('unannotated')
  class UnannotatedController {
    @Get()
    open(): string {
      return 'anyone';
    }
  }

  @Controller('doubled')
  @Policy.admin()
  class DoubledController {
    @Get()
    @Policy.public()
    open(): string {
      return 'which one?';
    }
  }

  async function boot(controller: new () => unknown): Promise<void> {
    const moduleRef = await Test.createTestingModule({
      imports: [HttpModule, AnonymousActorsModule],
      controllers: [controller],
    }).compile();
    const app = moduleRef.createNestApplication();
    try {
      await app.init();
    } finally {
      await app.close();
    }
  }

  it('fails the boot on a route without a policy, and names it [v1:M3]', async () => {
    await expect(boot(UnannotatedController)).rejects.toThrow(
      'GET /unannotated (UnannotatedController.open): no policy',
    );
  });

  it('fails the boot on a route with two policies', async () => {
    await expect(boot(DoubledController)).rejects.toThrow(
      'GET /doubled (DoubledController.open): 2 policies',
    );
  });
});
