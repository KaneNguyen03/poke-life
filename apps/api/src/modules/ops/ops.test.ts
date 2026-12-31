import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { basename, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Controller, Logger, Module, Post, type INestApplication } from '@nestjs/common';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AnonymousActorsModule, startApp } from '../../../test/setup/app.js';
import { Policy } from '../../common/policy.js';
import { HttpModule } from '../http/http.module.js';
import { OpsModule } from './ops.module.js';
import { SentryLogger, sentryEvent } from './sentry-logger.js';

const EMAIL = 'ann.visitor@example.com';
const TOKEN = 'tok_9f8e7d6c5b4a39281706';
const CLIENT_IP = '203.0.113.77';
const COOKIE = 'poke_rt=cookie-value-never-sent';
const BEARER = 'Bearer token-value-never-sent';
const ADDRESS = '12 Street Never Sent';

@Controller('broken')
@Policy.public()
class BrokenController {
  @Post('throws')
  throws(): never {
    throw new TypeError(`lookup failed for ${EMAIL} from ${CLIENT_IP}\nat ${ADDRESS}`);
  }
}

@Module({ controllers: [BrokenController] })
class BrokenModule {}

interface Received {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  body: string;
}

function standIn(answer: 'ok' | 'fail' | 'hang' | { redirectTo: () => string }) {
  const received: Received[] = [];
  const server: Server = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk: Buffer) => (body += chunk.toString()));
    request.on('end', () => {
      received.push({
        method: request.method ?? '',
        url: request.url ?? '',
        headers: request.headers,
        body,
      });
      if (answer === 'ok') response.end('{}');
      if (answer === 'fail') response.writeHead(500).end();
      if (typeof answer === 'object')
        response.writeHead(307, { location: answer.redirectTo() }).end();
    });
  });
  return {
    received,
    listen: () =>
      new Promise<number>((done) => {
        server.listen(0, '127.0.0.1', () => {
          done((server.address() as AddressInfo).port);
        });
      }),
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

async function bootWith(dsn: string | undefined) {
  if (dsn === undefined) vi.stubEnv('SENTRY_DSN', undefined);
  else vi.stubEnv('SENTRY_DSN', dsn);
  return startApp({ imports: [OpsModule, HttpModule, AnonymousActorsModule, BrokenModule] });
}

const throwOnce = (baseUrl: string) =>
  fetch(`${baseUrl}/broken/throws`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      cookie: COOKIE,
      authorization: BEARER,
      'cf-connecting-ip': CLIENT_IP,
    },
    body: JSON.stringify({ email: EMAIL, address: ADDRESS }),
  });

async function until(check: () => boolean, ms = 3_000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > ms) throw new Error('timed out');
    await sleep(20);
  }
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('error reports with SENTRY_DSN set', () => {
  const sentry = standIn('ok');
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    const port = await sentry.listen();
    ({ app, baseUrl } = await bootWith(`http://publickey1@127.0.0.1:${port}/42`));
  });

  afterAll(async () => {
    await app.close();
    sentry.close();
  });

  it('sends one envelope per thrown error, with the trace id, the type and the frames only', async () => {
    const response = await throwOnce(baseUrl);
    const problem = (await response.json()) as { code: string; traceId: string };
    expect(response.status).toBe(500);
    expect(problem.code).toBe('INTERNAL');
    await until(() => sentry.received.length === 1);

    const [request] = sentry.received;
    expect(request?.method).toBe('POST');
    expect(request?.url).toBe('/api/42/envelope/');
    expect(request?.headers['content-type']).toBe('application/x-sentry-envelope');
    expect(request?.headers['x-sentry-auth']).toBe(
      'Sentry sentry_version=7, sentry_key=publickey1, sentry_client=poke-life-api/2.0.0',
    );
    const [header, item, event, end] = (request?.body ?? '').split('\n');
    expect(end).toBe('');
    expect(JSON.parse(item ?? '')).toEqual({ type: 'event' });
    const parsed = JSON.parse(event ?? '') as Record<string, unknown> & {
      event_id: string;
      exception: { values: { type: string; stacktrace: { frames: { filename: string }[] } }[] };
    };
    expect(JSON.parse(header ?? '')).toEqual({
      event_id: parsed.event_id,
      sent_at: parsed.timestamp,
    });
    expect(Object.keys(parsed).sort()).toEqual([
      'event_id',
      'exception',
      'level',
      'logger',
      'message',
      'platform',
      'timestamp',
    ]);
    expect(parsed.event_id).toMatch(/^[0-9a-f]{32}$/);
    expect(parsed).toMatchObject({
      platform: 'node',
      level: 'error',
      logger: 'ProblemFilter',
      message: { formatted: `traceId=${problem.traceId}` },
    });
    const [exception] = parsed.exception.values;
    expect(exception?.type).toBe('TypeError');
    expect(exception?.stacktrace.frames.at(-1)?.filename).toBe('src/modules/ops/ops.test.ts');
  });

  it('holds no request body, cookie, Authorization, email, client address or environment value', async () => {
    await throwOnce(baseUrl);
    await until(() => sentry.received.length === 2);
    const body = sentry.received[1]?.body ?? '';
    for (const value of [EMAIL, 'ann.visitor', CLIENT_IP, ADDRESS, COOKIE, BEARER, 'never-sent'])
      expect(body).not.toContain(value);
    expect(body).not.toContain(process.cwd());
    for (const [name, value] of Object.entries(process.env))
      if (value && value.length >= 8 && name !== 'SENTRY_DSN') expect(body).not.toContain(value);
  });
});

describe('the frames of a report', () => {
  const NODE_MODULES_FILE = join(
    process.cwd(),
    '../../node_modules/@nestjs/core/router/router-proxy.js',
  );

  it('name files inside the API folder by their path from it, and any other by its node_modules path or its name', () => {
    const stack = [
      'Error: lookup failed for ann.visitor@example.com',
      `    at inApp (${process.cwd()}/src/modules/ops/ops.module.ts:3:7)`,
      `    at Router.handle (${NODE_MODULES_FILE}:6:17)`,
      `    at ${pathToFileURL(process.execPath).href}:1:1`,
      '    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)',
    ].join('\n');
    const event = sentryEvent('line', [stack, 'Ctx'], undefined);
    expect(event.exception?.values[0]?.stacktrace.frames.map((frame) => frame.filename)).toEqual([
      'node:internal/process/task_queues',
      basename(process.execPath),
      'node_modules/@nestjs/core/router/router-proxy.js',
      'src/modules/ops/ops.module.ts',
    ]);
    expect(JSON.stringify(event)).not.toContain(dirname(process.execPath));
    expect(JSON.stringify(event)).not.toMatch(/ann\.visitor/);
  });

  it("send no line of an error's message shaped like a frame, which is what the review's probe threw", () => {
    const thrown = [
      new Error(`bad input:\n    at ${EMAIL} (/private-path/${TOKEN}.js:1:1)`),
      new Error(`bad input:\n    at ${EMAIL} (${NODE_MODULES_FILE}:1:1)`),
      new Error(`bad input:\n    at file:///private-path/${TOKEN}.js:1:1`),
    ];
    for (const error of thrown) {
      const fromStack = sentryEvent('traceId=x', [error.stack, 'ProblemFilter'], undefined);
      const fromError = sentryEvent(error, [undefined, 'WsExceptionsHandler'], undefined);
      for (const event of [fromStack, fromError]) {
        expect(JSON.stringify(event)).not.toMatch(
          new RegExp(`${EMAIL}|ann\\.visitor|${TOKEN}|private-path`),
        );
        expect(
          event.exception?.values[0]?.stacktrace.frames.map((frame) => frame.filename),
        ).toContain('src/modules/ops/ops.test.ts');
      }
    }
  });
});

describe('a slow or failing Sentry', () => {
  it('never fails or slows the request, and drops reports past four in flight until they time out', async () => {
    const sentry = standIn('hang');
    const { app, baseUrl } = await bootWith(`http://k@127.0.0.1:${await sentry.listen()}/1`);
    try {
      for (let n = 0; n < 6; n += 1) {
        const started = Date.now();
        const response = await throwOnce(baseUrl);
        expect(response.status).toBe(500);
        expect(Date.now() - started).toBeLessThan(1_000);
      }
      await until(() => sentry.received.length === 4);
      await sleep(5_500);
      expect(sentry.received).toHaveLength(4);
      await throwOnce(baseUrl);
      await until(() => sentry.received.length === 5);
    } finally {
      await app.close();
      sentry.close();
    }
  }, 20_000);

  it('sends nothing to the address a redirect names, and logs the failure', async () => {
    const elsewhere = standIn('ok');
    const elsewherePort = await elsewhere.listen();
    const sentry = standIn({
      redirectTo: () => `http://127.0.0.1:${String(elsewherePort)}/api/1/envelope/`,
    });
    const { app, baseUrl } = await bootWith(`http://k@127.0.0.1:${await sentry.listen()}/1`);
    const warn = vi.spyOn(SentryLogger.prototype, 'warn');
    try {
      expect((await throwOnce(baseUrl)).status).toBe(500);
      await until(
        () =>
          sentry.received.length === 1 &&
          warn.mock.calls.some(
            ([line, context]) =>
              line === 'error_report_failed error=TypeError' && context === 'OpsModule',
          ),
      );
      await sleep(300);
      expect(sentry.received).toHaveLength(1);
      expect(elsewhere.received).toHaveLength(0);
    } finally {
      await app.close();
      sentry.close();
      elsewhere.close();
    }
  }, 10_000);

  it('answers the request when Sentry answers 500', async () => {
    const sentry = standIn('fail');
    const { app, baseUrl } = await bootWith(`http://k@127.0.0.1:${await sentry.listen()}/1`);
    const warn = vi.spyOn(SentryLogger.prototype, 'warn');
    try {
      expect((await throwOnce(baseUrl)).status).toBe(500);
      await until(() =>
        warn.mock.calls.some(
          ([line, context]) => line === 'error_report_failed status=500' && context === 'OpsModule',
        ),
      );
    } finally {
      await app.close();
      sentry.close();
    }
  });
});

describe('error reports without a usable SENTRY_DSN', () => {
  it.each([undefined, '', '   '])('opens no connection with SENTRY_DSN %j', async (dsn) => {
    const override = vi.spyOn(Logger, 'overrideLogger');
    const warn = vi.spyOn(Logger.prototype, 'warn');
    const fetches = vi.spyOn(globalThis, 'fetch');
    const { app, baseUrl } = await bootWith(dsn);
    try {
      expect((await throwOnce(baseUrl)).status).toBe(500);
      await sleep(200);
      expect(warn).not.toHaveBeenCalled();
      expect(override.mock.calls.filter(([logger]) => logger instanceof SentryLogger)).toEqual([]);
      expect(
        fetches.mock.calls.map(([url]) => (url instanceof Request ? url.url : url.toString())),
      ).toEqual([`${baseUrl}/broken/throws`]);
    } finally {
      await app.close();
    }
  });

  it.each([
    'not-a-dsn',
    'http://key@sentry.example.com/1',
    'https://sentry.example.com/1',
    'https://key@sentry.example.com/project',
    'https://key:secret@sentry.example.com/1',
    'https://%@sentry.example.com/1',
  ])('says so once at start, starts, and sends nothing with SENTRY_DSN %s', async (dsn) => {
    const warn = vi.spyOn(Logger.prototype, 'warn');
    const override = vi.spyOn(Logger, 'overrideLogger');
    const fetches = vi.spyOn(globalThis, 'fetch');
    const { app, baseUrl } = await bootWith(dsn);
    try {
      expect((await throwOnce(baseUrl)).status).toBe(500);
      await sleep(200);
      expect(warn.mock.calls).toEqual([['error_reports_off reason=SENTRY_DSN_not_a_dsn']]);
      expect(override.mock.calls.filter(([logger]) => logger instanceof SentryLogger)).toEqual([]);
      expect(fetches).toHaveBeenCalledTimes(1);
    } finally {
      await app.close();
    }
  });
});
