import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { basename, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConsoleLogger } from '@nestjs/common';

export const REPORT_TIMEOUT_MS = 5_000;
export const MAX_REPORTS_IN_FLIGHT = 4;
const OPS_CONTEXT = 'OpsModule';
const LOOPBACK_HOSTS = ['127.0.0.1', 'localhost', '[::1]'];
const FRAME = /^ {4}at (?:(.+?) \()?((?:file:\/\/|\/|node:).+?):(\d+):(\d+)\)?$/;
const ERROR_TYPE = /^([A-Za-z_$][\w$]*)(?::|$)/;
const FUNCTION_NAME = /^[\w$.<>[\] ]+$/;
const DSN_KEY = /^[\w-]+$/;

export interface SentryTarget {
  endpoint: string;
  publicKey: string;
}

interface Frame {
  function: string;
  filename: string;
  lineno: number;
  colno: number;
  in_app: boolean;
}

/**
 * The envelope endpoint and public key a DSN names, or `undefined` when the value is not a DSN
 * (https://develop.sentry.dev/sdk/overview/#parsing-the-dsn). Plain http is accepted for this host only.
 */
export function sentryTarget(dsn: string): SentryTarget | undefined {
  if (!URL.canParse(dsn)) return undefined;
  const url = new URL(dsn);
  const secure =
    url.protocol === 'https:' ||
    (url.protocol === 'http:' && LOOPBACK_HOSTS.includes(url.hostname));
  const path = /^(.*)\/(\d+)$/.exec(url.pathname);
  if (!secure || !DSN_KEY.test(url.username) || url.password || url.search || url.hash || !path)
    return undefined;
  return {
    endpoint: `${url.origin}${path[1] ?? ''}/api/${path[2] ?? ''}/envelope/`,
    publicKey: url.username,
  };
}

function shortPath(file: string): string {
  const inside = relative(process.cwd(), file);
  if (!inside.startsWith('..')) return inside;
  const modules = file.lastIndexOf('/node_modules/');
  return modules >= 0 ? file.slice(modules + 1) : basename(file);
}

function framesOf(stack: string): Frame[] {
  return stack
    .split('\n')
    .flatMap((line) => {
      const match = FRAME.exec(line);
      if (!match) return [];
      const [, name, location = '', lineno = '', colno = ''] = match;
      const file = location.startsWith('file://') ? fileURLToPath(location) : location;
      const internal = file.startsWith('node:');
      if (!internal && !existsSync(file)) return [];
      return [
        {
          function: name && FUNCTION_NAME.test(name) ? name : '<anonymous>',
          filename: internal ? file : shortPath(file),
          lineno: Number(lineno),
          colno: Number(colno),
          in_app: !internal && !file.includes('/node_modules/'),
        },
      ];
    })
    .reverse();
}

/**
 * One Sentry event for one error log line. It keeps the log line only when our code wrote it as a
 * string, and of a thrown error only its type and stack frames: an error's message can quote a
 * query's values, so it stays in the host's logs, found there by the log line's trace id.
 */
export function sentryEvent(message: unknown, params: unknown[], context: string | undefined) {
  const last = params.at(-1);
  const stack =
    message instanceof Error
      ? message.stack
      : params.find((param) => typeof param === 'string' && param.includes('\n    at '));
  return {
    event_id: randomUUID().replaceAll('-', ''),
    timestamp: new Date().toISOString(),
    platform: 'node',
    level: 'error',
    logger: params.length > 1 && typeof last === 'string' ? last : (context ?? 'api'),
    ...(typeof message === 'string' ? { message: { formatted: message } } : {}),
    ...(typeof stack === 'string'
      ? {
          exception: {
            values: [
              {
                type: ERROR_TYPE.exec(stack)?.[1] ?? 'Error',
                stacktrace: { frames: framesOf(stack) },
              },
            ],
          },
        }
      : {}),
  };
}

/**
 * Nest's console logger, which also sends every error it logs to Sentry, one envelope per error
 * (https://develop.sentry.dev/sdk/data-model/envelopes/). Sending never waits on,
 * or fails, the caller: it runs in the background, gives up after `REPORT_TIMEOUT_MS`, and drops a
 * report while `MAX_REPORTS_IN_FLIGHT` are still on their way.
 */
export class SentryLogger extends ConsoleLogger {
  private inFlight = 0;

  constructor(private readonly target: SentryTarget) {
    super();
  }

  override error(message: unknown, ...params: unknown[]): void {
    super.error(message, ...(params as string[]));
    if (this.inFlight >= MAX_REPORTS_IN_FLIGHT) return;
    this.inFlight += 1;
    void this.send(sentryEvent(message, params, this.context)).finally(() => {
      this.inFlight -= 1;
    });
  }

  private async send(event: ReturnType<typeof sentryEvent>): Promise<void> {
    const envelope = [
      { event_id: event.event_id, sent_at: event.timestamp },
      { type: 'event' },
      event,
    ];
    try {
      const response = await fetch(this.target.endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/x-sentry-envelope',
          'x-sentry-auth': `Sentry sentry_version=7, sentry_key=${this.target.publicKey}, sentry_client=poke-life-api/2.0.0`,
        },
        body: `${envelope.map((part) => JSON.stringify(part)).join('\n')}\n`,
        signal: AbortSignal.timeout(REPORT_TIMEOUT_MS),
        redirect: 'error',
      });
      await response.body?.cancel();
      if (!response.ok) this.warn(`error_report_failed status=${response.status}`, OPS_CONTEXT);
    } catch (error) {
      this.warn(
        `error_report_failed error=${error instanceof Error ? error.name : typeof error}`,
        OPS_CONTEXT,
      );
    }
  }
}
